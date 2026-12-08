export function Avatar({ name, size }: { name: string; size: 28 | 32 }) {
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)

  return (
    <span
      role='img'
      aria-label={name}
      style={{ width: size, height: size }}
      className='flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#f6b23c,#ef7f2b_55%,#2e3140_55%)] text-[11px] font-bold text-white'
    >
      {initials}
    </span>
  )
}
