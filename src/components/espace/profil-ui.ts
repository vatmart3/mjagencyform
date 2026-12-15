/* Style « réglages » de la page Mon profil : sobre, des contours fins,
   un seul bouton bleu à la fois. Réservé à cette page pour l'instant. */

export const CARD = "overflow-hidden rounded-[16px] border border-line bg-white";

export const FIELD =
  "h-11 w-full rounded-[10px] border border-[#d2d2d7] bg-white px-3.5 text-[16px] text-ink placeholder:text-faint transition-[border-color,box-shadow] duration-150 hover:border-[#aeaeb2] focus:border-blue focus:shadow-[0_0_0_4px_rgb(0_113_227/0.15)] focus:outline-none sm:text-[15px]";

export const LABEL = "grid gap-1.5 text-[13px] font-medium text-ink-soft";

const BTN_BASE =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] px-4 text-[14px] font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed sm:h-10";

export const BTN_PRIMARY = `${BTN_BASE} bg-blue text-white hover:bg-blue-hover disabled:bg-[#d2d2d7] disabled:text-white disabled:active:scale-100`;

export const BTN_SECONDARY = `${BTN_BASE} border border-[#d2d2d7] bg-white text-ink hover:border-[#aeaeb2] hover:bg-mist disabled:opacity-50`;

export const LINK_BTN =
  "inline-flex min-h-11 items-center text-[14px] font-medium transition-colors sm:min-h-0 disabled:opacity-50";
