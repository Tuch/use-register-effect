export const reportChangeEffect =
  (context: {onChange: (value: string) => void}) => (value: string) => {
    context.onChange(value);
  };

export const playbackEffect =
  (context: {videoRef: {current: HTMLVideoElement | null}}) =>
  (playing: boolean) => {
    if (playing) {
      void context.videoRef.current?.play();
    } else {
      context.videoRef.current?.pause();
    }
  };

export const autosaveEffect =
  (context: {save: (draft: string) => void}) => (draft: string) => {
    const timer = setTimeout(() => context.save(draft), 500);

    return () => clearTimeout(timer);
  };

export const trackNavigationEffect = (context: {
  track: (from: string, to: string) => void;
}) => {
  let previousPage: string | undefined;

  return (page: string) => {
    if (previousPage !== undefined) {
      context.track(previousPage, page);
    }
    previousPage = page;
  };
};

export const resetFormEffect =
  (context: {isDirty: () => boolean; reset: (name: string) => void}) =>
  (savedName: string) => {
    if (!context.isDirty()) {
      context.reset(savedName);
    }
  };

export const listenForEscapeEffect =
  (context: {handleEscape: () => void}) => () => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        context.handleEscape();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => document.removeEventListener('keydown', onKeyDown);
  };
