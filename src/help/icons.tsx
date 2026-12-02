/**
 * The few icons the help uses (Tabler outline paths), drawn here instead of
 * imported from @tabler/icons-react: small icon modules shared with other
 * screens would otherwise be merged into a help chunk by the bundler's
 * minimum chunk size, and those screens would then download the help.
 */
import type { SVGProps } from "react";

const PATHS = {
  search: ["M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0", "M21 21l-6 -6"],
  x: ["M18 6l-12 12", "M6 6l12 12"],
  bulb: ["M3 12h1m8 -9v1m8 8h1m-15.4 -6.4l.7 .7m12.1 -.7l-.7 .7", "M9 16a5 5 0 1 1 6 0a3.5 3.5 0 0 0 -1 3a2 2 0 0 1 -4 0a3.5 3.5 0 0 0 -1 -3", "M9.7 17l4.6 0"],
  alert: ["M12 9v4", "M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0", "M12 16h.01"],
  info: ["M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0", "M12 9h.01", "M11 12h1v4h1"],
  chevronRight: ["M9 6l6 6l-6 6"],
  arrowLeft: ["M5 12l14 0", "M5 12l6 6", "M5 12l6 -6"],
  arrowRight: ["M5 12l14 0", "M13 18l6 -6", "M13 6l6 6"],
} as const;

export type HelpIconName = keyof typeof PATHS;

export function HelpIcon({ name, ...props }: { name: HelpIconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
