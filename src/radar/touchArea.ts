// Below 768 px a control keeps its look but answers a touch in an invisible area of at least 44 px
// high, drawn by its `::before`. The neighbors sit side by side, so only the height grows (the
// icon buttons of a card also widen by 3 px on each side: their 6 px gap is then shared evenly).
//
// The insets of an absolute box are measured from the PADDING box, so a control with a 1 px
// border needs 1 px more on each side than the growth it wants from its border box (what the eye
// sees). A control without a border takes the growth as it is. Tailwind reads classes as plain
// text, so each one is written out whole.

// 28 px high with a border (the chips, Orden): 8 px of growth above and below, 44 px in all.
export const TOUCH_AREA_28 =
  "max-md:relative max-md:before:absolute max-md:before:-inset-x-px max-md:before:-inset-y-[9px] max-md:before:content-['']";
// About 36 px high, with or without a border (the filled, the outlined and the text buttons): their
// height depends on the line of the text, so the area is centered and 44 px high by itself, and
// the border does not matter.
export const TOUCH_AREA_36 =
  "max-md:relative max-md:before:absolute max-md:before:inset-x-0 max-md:before:top-1/2 max-md:before:h-11 max-md:before:-translate-y-1/2 max-md:before:content-['']";
// The bordered 30 px icon buttons of a card: 36 px wide (3 px of growth at the sides) and 44 px
// high (7 px above and below), from the border box.
export const TOUCH_AREA_ICON =
  "max-md:relative max-md:before:absolute max-md:before:-inset-x-1 max-md:before:-inset-y-2 max-md:before:content-['']";
// A bare glyph (the pencil, the help button), with no border: 36 px wide and 44 px high around it.
export const TOUCH_AREA_GLYPH =
  "max-md:relative max-md:before:absolute max-md:before:-inset-x-[11px] max-md:before:-inset-y-[15px] max-md:before:content-['']";
