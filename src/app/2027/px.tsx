import type { Art } from "./art";

/** 도트 그림 한 장. scale은 한 칸의 크기(px)예요. */
export default function Px({ art, scale, className }: { art: Art; scale: number; className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${art.w} ${art.h}`} width={art.w * scale} height={art.h * scale} shapeRendering="crispEdges" aria-hidden="true" style={{ display: "block" }}>
      {art.paths.map(([fill, d]) => (
        <path key={fill} fill={fill} d={d} />
      ))}
    </svg>
  );
}
