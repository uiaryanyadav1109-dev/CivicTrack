export type CursorVisualState =
  | 'default'
  | 'hover-button'
  | 'hover-link'
  | 'hover-card'
  | 'hover-image'
  | 'text'
  | 'drag'
  | 'disabled'
  | 'loading';

export interface CursorTargetDescriptor {
  tagName?: string;
  role?: string | null;
  type?: string | null;
  disabled?: boolean;
  ariaDisabled?: string | null;
  ariaBusy?: string | null;
  draggable?: boolean;
  contentEditable?: boolean;
  dataCursor?: string | null;
  className?: string;
  isCard?: boolean;
  isTextInput?: boolean;
  isImage?: boolean;
  isLink?: boolean;
  isButton?: boolean;
}

export function shouldEnableCustomCursor(params: {
  finePointer: boolean;
  hoverCapable: boolean;
  prefersReducedMotion: boolean;
  appReducedMotion: boolean;
  highContrast: boolean;
}): boolean {
  if (!params.finePointer || !params.hoverCapable) return false;
  if (params.prefersReducedMotion || params.appReducedMotion) return false;
  if (params.highContrast) return false;
  return true;
}

export function resolveCursorStateFromDescriptor(
  desc: CursorTargetDescriptor | null
): CursorVisualState {
  if (!desc) return 'default';
  if (desc.ariaBusy === 'true' || desc.dataCursor === 'loading') return 'loading';
  if (desc.disabled || desc.ariaDisabled === 'true' || desc.dataCursor === 'disabled') {
    return 'disabled';
  }
  if (desc.draggable || desc.dataCursor === 'drag') return 'drag';
  if (desc.isTextInput || desc.contentEditable || desc.dataCursor === 'text') return 'text';
  if (desc.isImage || desc.dataCursor === 'image') return 'hover-image';
  if (desc.isButton || desc.role === 'button' || desc.dataCursor === 'button') {
    return 'hover-button';
  }
  if (desc.isLink || desc.role === 'link' || desc.dataCursor === 'link') {
    return 'hover-link';
  }
  if (desc.isCard || desc.dataCursor === 'card') return 'hover-card';
  return 'default';
}

export function resolveCursorStateFromElement(
  target: Element | null
): { state: CursorVisualState; magneticEl: HTMLElement | null } {
  if (!target || typeof target.closest !== 'function') {
    return { state: 'default', magneticEl: null };
  }

  const busyEl = target.closest('[aria-busy="true"], [data-cursor="loading"]');
  if (busyEl) return { state: 'loading', magneticEl: null };

  const disabledEl = target.closest(':disabled, [aria-disabled="true"], [data-cursor="disabled"]');
  if (disabledEl) return { state: 'disabled', magneticEl: null };

  const dragEl = target.closest('[draggable="true"], [data-cursor="drag"]');
  if (dragEl) return { state: 'drag', magneticEl: null };

  const textEl = target.closest(
    'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, select, [contenteditable="true"], [data-cursor="text"]'
  );
  if (textEl) return { state: 'text', magneticEl: null };

  const imageEl = target.closest('img, [data-cursor="image"]');
  if (imageEl && !target.closest('button, a')) {
    return { state: 'hover-image', magneticEl: null };
  }

  const buttonEl = target.closest(
    'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"], [data-cursor="button"]'
  ) as HTMLElement | null;
  if (buttonEl) {
    const isMagnetic =
      buttonEl.hasAttribute('data-cursor-magnetic') ||
      buttonEl.classList.contains('ct-btn-primary') ||
      buttonEl.classList.contains('ct-btn-secondary');
    return { state: 'hover-button', magneticEl: isMagnetic ? buttonEl : null };
  }

  const linkEl = target.closest('a[href], [role="link"], [data-cursor="link"]') as HTMLElement | null;
  if (linkEl) {
    const isCtaLink =
      linkEl.hasAttribute('data-cursor-magnetic') ||
      linkEl.classList.contains('ct-btn-primary') ||
      linkEl.classList.contains('ct-btn-secondary');
    return { state: isCtaLink ? 'hover-button' : 'hover-link', magneticEl: isCtaLink ? linkEl : null };
  }

  const cardEl = target.closest('.ct-card-hover, [data-cursor="card"]');
  if (cardEl) return { state: 'hover-card', magneticEl: null };

  return { state: 'default', magneticEl: null };
}
