/**
 * Reusable SignVision AI brand mark:
 * two bold mint shapes forming a signing hand framed by four offset camera-focus corners.
 */
export default function SignVisionMark({ size = 44, animated = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 108 108"
      role="img"
      aria-label="SignVision AI emblem"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <rect width="108" height="108" rx="24" fill="#0B1020" />
      <g className={animated ? 'sv-anim-brackets' : undefined} style={{ transformOrigin: '54px 54px' }}>
        <path
          d="M39.0,30.5 L30.5,30.5 L30.5,39.0 M66.5,33.2 L74.8,33.2 L74.8,41.5 M41.5,74.8 L33.2,74.8 L33.2,66.5 M69.0,77.5 L77.5,77.5 L77.5,69.0"
          fill="none"
          stroke="#99F6E4"
          strokeOpacity="0.86"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g className={animated ? 'sv-anim-hand' : undefined} style={{ transformOrigin: '54px 54px' }}>
        <path
          d="M35.5,53.0 C34.0,50.0 36.8,46.8 40.2,48.2 C43.5,49.6 45.2,52.8 46.2,56.6 C47.4,61.5 50.5,65.4 56.2,67.2 C60.6,68.6 60.2,74.2 54.2,74.8 C45.2,75.6 39.6,69.2 38.0,61.2 C37.2,57.2 36.6,55.2 35.5,53.0 Z"
          fill="#2DD4BF"
        />
        <path
          d="M46.4,50.0 C45.8,43.0 45.4,37.6 47.6,35.8 C49.6,34.4 50.8,37.2 51.0,44.2 C51.4,36.2 52.4,32.8 54.6,32.8 C56.8,32.8 57.2,37.4 57.0,44.4 C57.6,37.6 58.8,34.6 61.0,35.0 C63.0,35.4 62.8,40.6 62.4,46.8 C63.4,41.2 65.0,39.2 66.8,40.2 C68.8,41.4 69.0,52.8 67.6,58.6 C65.6,65.2 59.2,65.8 53.2,62.6 C49.2,60.4 47.0,56.2 46.4,50.0 Z"
          fill="#59F2BF"
        />
      </g>
    </svg>
  );
}
