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
