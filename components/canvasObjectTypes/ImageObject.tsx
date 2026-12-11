import Image from "next/image";
import type { ImageObject as I } from "./types";

export default function TestCircleObject({ obj }: { obj: I }) {
  return (
    <Image
      src={obj.url}
      alt=""
      fill
      style={{
        width: "100%",
        height: "100%",
        objectFit: "fill",
        pointerEvents: "none",
        userSelect: "none"
      }}
      draggable={false}
    />
  );
}
