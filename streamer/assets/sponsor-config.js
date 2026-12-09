export const sponsorDefaults = Object.freeze({
  width: 600,
  height: 180,
  fontSize: 64,
  speed: 1,
  opacity: 0,
  animation: "none",
  duration: 10,
  interval: 0,
  radius: 24,
  orientation: "horizontal",
  theme: "dark",
  productIds: [],
  sound: false,
  sponsor: Object.freeze({
    imageSize: 116,
    textSize: 64,
    imageDuration: 2,
    textDuration: 3,
    lightIntensity: 0.55,
  }),
});
const number = (v, fallback, min, max) =>
  Number.isFinite(Number(v))
    ? Math.max(min, Math.min(max, Number(v)))
    : fallback;
export function sponsorConfig(input = {}) {
  const s = input.sponsor || {},
    d = sponsorDefaults.sponsor;
  return {
    ...sponsorDefaults,
    ...input,
    width: number(input.width, 600, 200, 3840),
    height: number(input.height, 180, 80, 3840),
    speed: number(input.speed, 1, 0.5, 3),
    opacity: number(input.opacity, 0, 0, 1),
    theme: input.theme === "light" ? "light" : "dark",
    sound: false,
    sponsor: {
      imageSize: number(s.imageSize, d.imageSize, 24, 320),
      textSize: number(s.textSize, d.textSize, 16, 160),
      imageDuration: number(s.imageDuration, d.imageDuration, 0.5, 30),
      textDuration: number(s.textDuration, d.textDuration, 0.5, 30),
      lightIntensity: number(s.lightIntensity, d.lightIntensity, 0, 1),
    },
  };
}
export function sponsorTiming(config) {
  const { imageDuration, textDuration } = config.sponsor;
  const hold = imageDuration * 1000,
    slide = 800 / config.speed,
    text = textDuration * 1000;
  const hide = 380 / config.speed,
    home = 750 / config.speed,
    flip = 1200 / config.speed;
  const half = hold + slide + text + hide + home + flip;
  return { hold, slide, text, hide, home, flip, half, total: half * 2 };
}
