// Small hand-drawn marks, slightly wobbly on purpose, in place of an icon library.
const G = ({ size = 18, children, ...p }) => (
  <svg className="glyph" width={size} height={size} viewBox="0 0 24 24" aria-hidden {...p}>
    {children}
  </svg>
);

export const ChevronLeft = (p) => (
  <G {...p}>
    <path d="M15.2 4.6c-2.4 2.3-4.6 4.6-7 7.3 2.3 2.4 4.6 4.8 7.1 7.4" />
  </G>
);
export const ChevronRight = (p) => (
  <G {...p}>
    <path d="M8.8 4.6c2.4 2.3 4.6 4.6 7 7.3-2.3 2.4-4.6 4.8-7.1 7.4" />
  </G>
);
export const Plus = (p) => (
  <G {...p}>
    <path d="M12.2 4.4c-.2 5-.1 10 .1 15.2M4.5 12.3c5-.3 10-.2 15.1 0" />
  </G>
);
export const Cross = (p) => (
  <G {...p}>
    <path d="M6 6.2c4 3.9 8 7.8 12.1 11.7M18 6c-4 4-7.9 8-11.9 12.1" />
  </G>
);
export const Note = (p) => (
  <G {...p}>
    <path d="M9.3 17.4V5.6c3.4-.8 6.6-1.4 9.8-2v11.3" />
    <ellipse cx="6.9" cy="17.6" rx="2.6" ry="2.1" />
    <ellipse cx="16.7" cy="15.1" rx="2.6" ry="2.1" />
  </G>
);
export const Pencil = (p) => (
  <G {...p}>
    <path d="M4.6 19.5c.3-1.6.6-3.2 1-4.8L15.8 4.4c1-1 2.6-1 3.6.1 1 1 1 2.5 0 3.5L9.3 18.3c-1.6.4-3.1.8-4.7 1.2zM13.9 6.4l3.6 3.6" />
  </G>
);
export const Expand = (p) => (
  <G {...p}>
    <path d="M13.8 4.3c2 0 4 0 6 .1-.1 2-.1 4 0 6M20 4.2c-2.5 2.6-5 5-7.6 7.6M10.2 19.8c-2 0-4 0-6-.1.1-2 .1-4 0-6M4 19.9c2.5-2.6 5-5 7.6-7.6" />
  </G>
);

export const Heart = ({ size = 12, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...p}>
    <path
      fill="currentColor"
      d="M12 21.2C6.4 16.9 2.6 13.4 2.6 8.9 2.6 5.7 5 3.4 7.9 3.4c1.8 0 3.2.9 4.1 2.3.9-1.4 2.3-2.3 4.1-2.3 2.9 0 5.3 2.3 5.3 5.5 0 4.5-3.8 8-9.4 12.3z"
    />
  </svg>
);

/** A wobbly hand-drawn underline. */
export const Squiggle = ({ color = "currentColor" }) => (
  <svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden>
    <path
      d="M1 3.5c6-3 10 3 16 0s10-3 16 0 10 3 16 0 10-3 16 0 10 3 16 0 10-3 18 0"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);
