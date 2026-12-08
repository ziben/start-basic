/**
 * 数据范围选择器组件
 * 用于选择权限的数据访问范围
 */

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'

interface DataScopeSelectorProps {
    value?: string
    onValueChange: (value: string) => void
    disabled?: boolean
}

const dataScopeOptions = [
    { value: 'ALL', label: '全部数据', description: '可访问所有数据', color: 'border-destructive/25 bg-destructive/10 text-destructive' },
    { value: 'ORG', label: '本组织', description: '仅本组织数据', color: 'border-primary/25 bg-primary/10 text-primary' },
    { value: 'DEPT', label: '本部门', description: '仅本部门数据', color: 'border-[#25764a]/25 bg-[#25764a]/10 text-[#25764a] dark:text-[#5fc48a]' },
    { value: 'DEPT_AND_SUB', label: '本部门及子部门', description: '本部门及其子部门数据', color: 'border-chart-2/30 bg-chart-2/15 text-[#9a5f12] dark:text-chart-2' },
    { value: 'SELF', label: '仅自己', description: '仅自己的数据', color: 'border-border bg-muted text-muted-foreground' },
]

export function DataScopeSelector({
    value = 'SELF',
    onValueChange,
    disabled = false,
}: DataScopeSelectorProps) {
    const selectedOption = dataScopeOptions.find(opt => opt.value === value)

    return (
        <Select value={value} onValueChange={onValueChange} disabled={disabled}>
            <SelectTrigger>
                <SelectValue>
                    {selectedOption && (
                        <div className='flex items-center gap-2'>
                            <Badge variant='outline' className={`text-xs ${selectedOption.color}`}>
                                {selectedOption.label}
                            </Badge>
                        </div>
                    )}
                </SelectValue>
            </SelectTrigger>
            <SelectContent>
                {dataScopeOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                        <div className='flex flex-col gap-1'>
                            <div className='flex items-center gap-2'>
                                <Badge variant='outline' className={`text-xs ${option.color}`}>
                                    {option.label}
                                </Badge>
                            </div>
                            <span className='text-xs text-muted-foreground'>{option.description}</span>
                        </div>
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    )
}
