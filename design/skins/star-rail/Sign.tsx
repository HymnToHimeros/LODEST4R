// Our own small signs for the seven elements, drawn as single shapes with straight edges.
const SHAPES: Record<string, string> = {
  Physical: "M12 1.500 14 10l8.500 2-8.500 2-2 8.500-2-8.500L1.500 12 10 10ZM5 5l3 2-1 1ZM19 5l-2 3-1-1ZM19 19l-3-2 1-1ZM5 19l2-3 1 1Z",
  Fire: "M12.500 1.500 18.500 11v5l-6.500 6.500L5.500 16v-4.500L9 7l1.500 4ZM12 12.500 9 16.500l3 3 3-3Z",
  Ice: "M12 1.500 21 6.750v10.500L12 22.500 3 17.250V6.750ZM12 4 5 8v8l7 4 7-4V8ZM12 7l1.200 3.800L17 12l-3.800 1.200L12 17l-1.200-3.800L7 12l3.800-1.200Z",
  Lightning: "M15 1.500 4.500 13.500H11L8 22.500 19.500 9.500H13ZM19 15l2 0-4 6h-2ZM3 9h2l4-6H7Z",
  Wind: "M2 8.500 15 3v2.500L6.500 9H22L9 14.500V12l3-1.250H2ZM6 17l13-4v2.300L13 17.250h6L9 22v-2.300l2-1H6Z",
  Quantum: "M12 1.500 22.500 12 12 22.500 1.500 12ZM12 4.500 4.500 12 12 19.500 19.500 12ZM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM12 10.250a1.750 1.750 0 1 0 0 3.500 1.750 1.750 0 0 0 0-3.500Z",
  Imaginary: "M12 1.500 15 6l-2 1.500v3L16 9l5-.5L18.500 13l-2.500-.3-2 1.300 2 3.500L12 22.500 8 17.500l2-3.500-2-1.300-2.500.3L3 8.500 8 9l3 1.500v-3L9 6Z",
};
export const Sign = ({ of }: { of: string }) => (SHAPES[of] ? <svg class="sign" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d={SHAPES[of]} /></svg> : null);
