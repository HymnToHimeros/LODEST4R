// Our own small signs for the five kinds of damage, drawn like marks on a plan.
const SHAPES: Record<string, string> = {
  Physical: "M12 2 22 12 12 22 2 12ZM12 5.200 5.200 12 12 18.800 18.800 12ZM11.200 8h1.600v3.200H16v1.600h-3.200V16h-1.600v-3.200H8v-1.600h3.200Z",
  Heat: "M12 2l3.500 5.500L14 11l3.500-1.500L20 15l-3.500 7h-9L4 15l3-6 2.500 2ZM12 13l-3 4 1.500 3h3L15 17Z",
  Electric: "M14.500 2 5 13.500h5.500L9 22l10-12h-6ZM2.500 5h4v1.500h-4ZM17.500 17.500h4V19h-4Z",
  Cryo: "M11.200 2h1.600v6.600l5.700-3.300.8 1.400L13.600 10v4l5.700 3.300-.8 1.400-5.700-3.300V22h-1.600v-6.600l-5.700 3.300-.8-1.400L10.400 14v-4L4.700 6.700l.8-1.400 5.700 3.300ZM8 2h1.600v3H8ZM14.400 19H16v3h-1.600Z",
  Nature: "M4 4h8a8 8 0 0 1 8 8v8h-8a8 8 0 0 1-8-8ZM6 6v6a6 6 0 0 0 5 5.900L18 18v-6a6 6 0 0 0-6-6ZM8 9.100 9.100 8 16 14.900 14.900 16Z",
};
export const Sign = ({ of }: { of: string }) => (SHAPES[of] ? <svg class="sign" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d={SHAPES[of]} /></svg> : null);
