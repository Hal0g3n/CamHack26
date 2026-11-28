/** Dashed while searching; solid with a check when aligned. */
export function Reticle({ aligned }: { aligned: boolean }) {
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <ellipse
        cx="50"
        cy="50"
        rx="28"
        ry="38"
        fill="none"
        strokeWidth="2"
        strokeDasharray={aligned ? undefined : '6 5'}
        className={aligned ? 'stroke-lime' : 'stroke-white'}
      />
      <path
        d="M10 22V10H22 M78 10H90V22 M90 78V90H78 M22 90H10V78"
        fill="none"
        strokeWidth="3"
        className={aligned ? 'stroke-lime' : 'stroke-white'}
      />
      {aligned && <path d="M42 88l6 6 11-12" fill="none" strokeWidth="4" className="stroke-lime" />}
    </svg>
  );
}
