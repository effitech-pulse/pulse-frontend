declare module 'react-grid-layout' {
  import type { ComponentType, ReactNode } from 'react';
  export interface Layout {
    i: string;
    x: number;
    y: number;
    w: number;
    h: number;
    minW?: number;
    minH?: number;
  }
  const GridLayout: ComponentType<{
    children: ReactNode;
    width: number;
    cols: number;
    rowHeight: number;
    margin: [number, number];
    containerPadding: [number, number];
    layout: Layout[];
    isDraggable: boolean;
    isResizable: boolean;
    draggableHandle?: string;
    compactType: null;
    preventCollision: boolean;
    onDragStop?: (layout: Layout[]) => void;
    onResizeStop?: (layout: Layout[]) => void;
    useCSSTransforms?: boolean;
  }>;
  export default GridLayout;
}
