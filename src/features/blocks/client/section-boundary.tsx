"use client";

import { Component, type ReactNode } from "react";

interface SectionBoundaryProps {
  readonly fallback: ReactNode;
  readonly children: ReactNode;
}

interface SectionBoundaryState {
  readonly failed: boolean;
}

// Errors thrown while the browser renders inside a section stay inside it. The server does not use this: there
// the renderer catches what a block throws.
export class SectionBoundary extends Component<SectionBoundaryProps, SectionBoundaryState> {
  override state: SectionBoundaryState = { failed: false };

  static getDerivedStateFromError(): SectionBoundaryState {
    return { failed: true };
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
