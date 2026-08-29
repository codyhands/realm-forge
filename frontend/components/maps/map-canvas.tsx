"use client";

import {
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
} from "react-konva";
import type Konva from "konva";
import {
  forwardRef,
  useEffect,
  useState,
} from "react";

import type { MapLabel, MapStroke } from "@/lib/types";

type Props = {
  width: number;
  height: number;
  backgroundImageUrl: string | null;
backgroundVisible: boolean;

  strokes: MapStroke[];
  labels: MapLabel[];

  tool: "brush" | "label";
  brushColor: string;
  brushWidth: number;

  terrainVisible: boolean;
  labelsVisible: boolean;
  gridVisible: boolean;

  gridLines: number[][];

  onStrokeStart: (x: number, y: number) => void;
  onStrokeMove: (x: number, y: number) => void;
  onStrokeEnd: () => void;

  onAddLabel: (x: number, y: number) => void;
  onEditLabel: (label: MapLabel) => void;
  onMoveLabel: (id: string, x: number, y: number) => void;
};

const CANVAS_COLORS = {
  background: "#1c170f",
  grid: "#332a1e",
  labelText: "#ede6d9",
  labelBg: "#241e15",
};

const MapCanvas = forwardRef<Konva.Stage, Props>(function MapCanvas(
  {
    width,
    height,
    backgroundImageUrl,
backgroundVisible,
    strokes,
    labels,
    tool,
    brushColor,
    brushWidth,
    terrainVisible,
    labelsVisible,
    gridVisible,
    gridLines,
    onStrokeStart,
    onStrokeMove,
    onStrokeEnd,
    onAddLabel,
    onEditLabel,
    onMoveLabel,
  },
  ref
) {
  const [backgroundImage, setBackgroundImage] =
  useState<HTMLImageElement | null>(null);

useEffect(() => {
  if (!backgroundImageUrl) {
    setBackgroundImage(null);
    return;
  }

  const image = new window.Image();
  image.crossOrigin = "anonymous";

  image.onload = () => {
    setBackgroundImage(image);
  };

  image.onerror = () => {
    console.error(
      "Could not load AI map background:",
      backgroundImageUrl
    );

    setBackgroundImage(null);
  };

  image.src = backgroundImageUrl;

  return () => {
    image.onload = null;
    image.onerror = null;
  };
}, [backgroundImageUrl]);

  function pointer(e: any) {
    const stage = e.target.getStage();

    if (!stage) return null;

    const pos = stage.getPointerPosition();

    if (!pos) return null;

    return {
      x: pos.x,
      y: pos.y,
    };
  }

  function handleDown(e: any) {
    const pos = pointer(e);

    if (!pos) return;

    if (tool === "brush") {
      onStrokeStart(pos.x, pos.y);
    }
  }

  function handleMove(e: any) {
    if (tool !== "brush") return;

    const pos = pointer(e);

    if (!pos) return;

    onStrokeMove(pos.x, pos.y);
  }

  function handleClick(e: any) {
    if (tool !== "label") return;

    /*
     * Only create a new label when the user clicked the map
     * background rather than an existing label.
     */
    if (e.target.name?.() === "map-label") return;

    const pos = pointer(e);

    if (!pos) return;

    onAddLabel(pos.x, pos.y);
  }

  return (
    <Stage
      ref={ref}
      width={width}
      height={height}
      onMouseDown={handleDown}
      onMouseMove={handleMove}
      onMouseUp={onStrokeEnd}
      onMouseLeave={onStrokeEnd}
      onTouchStart={handleDown}
      onTouchMove={handleMove}
      onTouchEnd={onStrokeEnd}
      onClick={handleClick}
      onTap={handleClick}
      style={{
        cursor: tool === "brush" ? "crosshair" : "default",
      }}
    >
      <Layer>
  <Rect
    x={0}
    y={0}
    width={width}
    height={height}
    fill={CANVAS_COLORS.background}
    listening={true}
  />

  {backgroundVisible && backgroundImage && (
    <KonvaImage
      image={backgroundImage}
      x={0}
      y={0}
      width={width}
      height={height}
      listening={false}
    />
  )}
</Layer>

      {gridVisible && (
        <Layer listening={false}>
          {gridLines.map((points, index) => (
            <Line
              key={index}
              points={points}
              stroke={CANVAS_COLORS.grid}
              strokeWidth={1}
              listening={false}
            />
          ))}
        </Layer>
      )}

      {terrainVisible && (
        <Layer listening={false}>
          {strokes.map((stroke) => (
            <Line
              key={stroke.id}
              points={stroke.points}
              stroke={stroke.color}
              strokeWidth={stroke.width}
              lineCap="round"
              lineJoin="round"
              tension={0.15}
              listening={false}
            />
          ))}
        </Layer>
      )}

      {labelsVisible && (
        <Layer>
          {labels.map((label) => (
            <Text
              key={label.id}
              name="map-label"
              x={label.x}
              y={label.y}
              text={label.text}
              fill={CANVAS_COLORS.labelText}
              padding={6}
              fontSize={16}
              draggable
              shadowColor={CANVAS_COLORS.labelBg}
              shadowBlur={4}
              shadowOpacity={1}
              onClick={() => onEditLabel(label)}
              onTap={() => onEditLabel(label)}
              onDragEnd={(e) => {
                onMoveLabel(
                  label.id,
                  e.target.x(),
                  e.target.y()
                );
              }}
            />
          ))}
        </Layer>
      )}
    </Stage>
  );
});

export default MapCanvas;
