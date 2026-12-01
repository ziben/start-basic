/**
 * User Service - 纯业务逻辑层 (Prisma 实现)
 * [迁移自 admin/shared/services/user.service.ts]
 */

import prisma from '@/shared/lib/db'
import type { Prisma } from '~/generated/prisma/client'
import {
    assertCanManageTargetRole,
    isSuperAdminRole,
    serializeAdminUser,
    serializeAdminUsers,
    isValidUserSortField,
    type PrismaUser,
} from '~/modules/identity/shared/utils/user-admin-utils'
import { auth } from '~/modules/auth/shared/lib/auth'
import { ServiceError } from '~/shared/utils/service-error'

// ============ 类型定义 ============

export interface ListUsersInput {
    page?: number
    pageSize?: number
    filter?: string
    banned?: boolean
    sortBy?: string
    sortDir?: 'asc' | 'desc'
}

export interface CreateUserInput {
    email: string
    password: string
    name: string
    role?: string
    username?: string
    banned?: boolean
}

export interface UpdateUserInput {
    name?: string
    username?: string | null
    role?: string | null
    banned?: boolean | null
    banReason?: string | null
    banExpires?: string | null
}

// ============ Service 实现 ============

export const UserService = {
    /**
     * 获取用户列表（分页）
     */
    async getList(input: ListUsersInput = {}) {
        try {
            const { page = 1, pageSize = 10, filter = '', banned, sortBy, sortDir } = input

            const q = filter.trim()
            const whereClause: Prisma.UserWhereInput = {
                ...(q
                    ? {
                        OR: [
                            { id: { contains: q } },
                            { name: { contains: q } },
                            { email: { contains: q } },
                            { username: { contains: q } },
                        ],
                    }
                    : {}),
                ...(typeof banned === 'boolean' ? { banned } : {}),
            }

            const orderBy: Prisma.UserOrderByWithRelationInput =
                sortBy && isValidUserSortField(sortBy)
                    ? { [sortBy]: sortDir ?? 'asc' }
                    : { createdAt: 'desc' }

            const [total, users] = await Promise.all([
                prisma.user.count({ where: whereClause }),
                prisma.user.findMany({
                    where: whereClause,
                    orderBy,
                    skip: (page - 1) * pageSize,
                    take: pageSize,
                    include: {
                        accounts: {
                            select: {
                                id: true,
                                providerId: true,
                                accountId: true,
                                createdAt: true,
                            },
                        },
                    },
                }),
            ])

            const items = serializeAdminUsers(users as PrismaUser[])
            const pageCount = Math.ceil(total / pageSize)

            return {
                items,
                total,
                page,
                pageSize,
                pageCount,
            }
        } catch (error) {
            console.error('获取用户列表失败:', error)
            throw new Error('获取用户列表失败')
        }
    },

    /**
     * 获取单个用户
     */
    async getById(id: string) {
        try {
            const user = await prisma.user.findUnique({
                where: { id },
            })

            if (!user) {
                throw new Error('用户不存在')
            }

            return serializeAdminUser(user as PrismaUser)
        } catch (error) {
            console.error('获取用户失败:', error)
            throw new Error('获取用户失败')
        }
    },

    /**
     * 创建用户
     */
    async create(input: CreateUserInput, headers?: Headers, actorRole?: string | null) {
        try {
            if (actorRole !== undefined) {
                assertCanManageTargetRole(actorRole, null, input.role)
            }

            // 1. 使用 better-auth admin API 创建用户
            const result = await auth.api.createUser({
                headers,
                body: {
                    email: input.email,
                    password: input.password,
                    name: input.name,
                    role: input.role as any,
                    data: {
                        username: input.username,
                    },
                },
            })

            if (!result || !result.user) {
                throw new Error('创建认证用户失败')
            }

            const newUserId = result.user.id

            // 2. 更新额外信息（封禁状态等）
            const updated = await prisma.user.update({
                where: { id: newUserId },
                data: {
                    role: input.role,
                    banned: input.banned,
                    username: input.username ?? undefined,
                },
            })

            // 3. 发布用户创建事件
            try {
                const { appEventBus } = await import('~/modules/events')
                await appEventBus.emit('auth.user.created', {
                    userId: updated.id,
                    email: updated.email,
                    name: updated.name,
                    username: updated.username ?? undefined,
                    role: updated.role ?? undefined,
                    createdAt: updated.createdAt,
                })
            } catch (hookError) {
                // 钩子失败不影响用户创建
                console.error('[UserService] User creation hooks failed:', hookError)
            }

            return serializeAdminUser(updated as PrismaUser)
        } catch (error) {
            console.error('创建用户失败:', error)
            throw error instanceof Error ? error : new Error('创建用户失败')
        }
    },

    /**
     * 更新用户
     */
    async update(id: string, data: UpdateUserInput, actorRole?: string | null) {
        try {
            const user = await prisma.user.findUnique({
                where: { id },
            })

            if (!user) {
                throw new Error('用户不存在')
            }

            if (actorRole !== undefined) {
                assertCanManageTargetRole(actorRole, user.role, data.role)
            }

            // 准备更新数据
            const updateData: Prisma.UserUpdateInput = {}
            if (data.name !== undefined) updateData.name = data.name
            if (data.username !== undefined) updateData.username = data.username
            if (data.role !== undefined) updateData.role = data.role
            if (data.banned !== undefined) updateData.banned = data.banned
            if (data.banReason !== undefined) updateData.banReason = data.banReason
            if (data.banExpires !== undefined) {
                updateData.banExpires = data.banExpires ? new Date(data.banExpires) : null
            }

            // 更新用户并在封禁时立即吊销全部活跃会话
            const updatedUser = await prisma.$transaction(async (tx) => {
                const nextUser = await tx.user.update({
                    where: { id },
                    data: updateData,
                })

                if (data.banned === true) {
                    await tx.session.deleteMany({ where: { userId: id } })
                }

                return nextUser
            })

            return serializeAdminUser(updatedUser as PrismaUser)
        } catch (error) {
            console.error('更新用户失败:', error)
            throw error instanceof Error ? error : new Error('更新用户失败')
        }
    },

    /**
     * 删除用户
     */
    async delete(id: string, actorRole?: string | null) {
        try {
            const user = await prisma.user.findUnique({
                where: { id },
            })

            if (!user) {
                throw new Error('用户不存在')
            }

            if (actorRole !== undefined) {
                assertCanManageTargetRole(actorRole, user.role)
            }

            await prisma.$transaction(async (tx) => {
                await tx.session.deleteMany({ where: { userId: id } })
                await tx.account.deleteMany({ where: { userId: id } })
                // Member.user 已在 db/prisma/schema.prisma 配置 onDelete: Cascade，删除用户时由数据库级联清理成员关系
                await tx.user.delete({ where: { id } })
            })

            return { success: true as const, id }
        } catch (error) {
            if (error instanceof ServiceError) throw error
            console.error('删除用户失败:', error)
            throw new Error('删除用户失败')
        }
    },

    /**
     * 批量删除用户
     */
    async bulkDelete(ids: string[], actorRole?: string | null) {
        try {
            if (actorRole !== undefined && !isSuperAdminRole(actorRole) && ids.length > 0) {
                const targets = await prisma.user.findMany({
                    where: { id: { in: ids } },
                    select: { role: true },
                })
                for (const target of targets) {
                    assertCanManageTargetRole(actorRole, target.role)
                }
            }

            const deletedCount = await prisma.$transaction(async (tx) => {
                await tx.session.deleteMany({ where: { userId: { in: ids } } })
                await tx.account.deleteMany({ where: { userId: { in: ids } } })
                // Member.user 已在 db/prisma/schema.prisma 配置 onDelete: Cascade，批量删除用户时由数据库级联清理成员关系
                const deleted = await tx.user.deleteMany({ where: { id: { in: ids } } })
                return deleted.count
            })

            return { success: true as const, count: deletedCount }
        } catch (error) {
            if (error instanceof ServiceError) throw error
            console.error('批量删除用户失败:', error)
            throw new Error('批量删除用户失败')
        }
    },

    /**
     * 批量封禁用户
     */
    async bulkBan(ids: string[], banned: boolean, banReason?: string | null, banExpires?: string | null, actorRole?: string | null) {
        try {
            if (actorRole !== undefined && !isSuperAdminRole(actorRole) && ids.length > 0) {
                const targets = await prisma.user.findMany({
                    where: { id: { in: ids } },
                    select: { role: true },
                })
                for (const target of targets) {
                    assertCanManageTargetRole(actorRole, target.role)
                }
            }

            const updateData = banned
                ? {
                    banned: true,
                    banReason: banReason ?? null,
                    banExpires: banExpires ? new Date(banExpires) : null,
                }
                : {
                    banned: false,
                    banReason: null,
                    banExpires: null,
                }

            const count = await prisma.$transaction(async (tx) => {
                const result = await tx.user.updateMany({
                    where: { id: { in: ids } },
                    data: updateData,
                })

                if (banned) {
                    await tx.session.deleteMany({ where: { userId: { in: ids } } })
                }

                return result.count
            })

            return { success: true as const, count }
        } catch (error) {
            if (error instanceof ServiceError) throw error
            console.error('批量封禁用户失败:', error)
            throw new Error('批量封禁用户失败')
        }
    },

    /**
     * 更新用户角色
     */
    async setRole(userId: string, role: string) {
        await prisma.user.update({
            where: { id: userId },
            data: { role },
        })
        return { success: true as const }
    },
}

export default UserService
