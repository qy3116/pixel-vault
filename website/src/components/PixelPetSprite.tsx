import type { PixelPet } from '@/data/pixelPets'

interface PixelPetSpriteProps {
  pet: PixelPet
  className?: string
  hopping?: boolean
}

export function PixelPetSprite({ pet, className = 'size-12', hopping = false }: PixelPetSpriteProps) {
  return (
    <svg
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-label={pet.label}
      className={`pet-sprite ${hopping ? 'pet-hopping' : ''} ${className}`}
    >
      {pet.body.map(([x, y, w, h, fill, op], idx) => (
        <rect key={`b-${idx}`} x={x} y={y} width={w} height={h} fill={fill} opacity={op} />
      ))}
      <g className="pet-eye">
        {pet.eyes.map(([x, y, w, h, fill, op], idx) => (
          <rect key={`e-${idx}`} x={x} y={y} width={w} height={h} fill={fill} opacity={op} />
        ))}
      </g>
    </svg>
  )
}
