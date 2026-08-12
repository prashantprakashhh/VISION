import sanitizeHtml from "sanitize-html";

const allowedTags = [
  "svg", "g", "path", "circle", "ellipse", "line", "polyline", "polygon", "rect",
  "text", "tspan", "defs", "linearGradient", "radialGradient", "stop", "clipPath",
  "mask", "title", "desc",
];

const geometryAttributes = [
  "id", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry",
  "width", "height", "d", "points", "transform", "fill", "fill-opacity", "stroke",
  "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-opacity",
  "opacity", "offset", "stop-color", "stop-opacity", "font-size", "font-family", "font-weight",
  "text-anchor", "dominant-baseline", "dx", "dy", "gradientUnits", "gradientTransform",
  "clip-path", "mask",
];

export function sanitizeSvgMarkup(value?: string | null): string | null {
  const source = value?.trim();
  if (!source || !/^<svg\b/i.test(source) || !/<\/svg>$/i.test(source)) return null;
  const cleaned = sanitizeHtml(source, {
    allowedTags,
    allowedAttributes: {
      svg: ["xmlns", "viewBox", "width", "height", "role", "aria-label", "preserveAspectRatio"],
      g: geometryAttributes,
      path: geometryAttributes,
      circle: geometryAttributes,
      ellipse: geometryAttributes,
      line: geometryAttributes,
      polyline: geometryAttributes,
      polygon: geometryAttributes,
      rect: geometryAttributes,
      text: geometryAttributes,
      tspan: geometryAttributes,
      defs: ["id"],
      linearGradient: geometryAttributes,
      radialGradient: geometryAttributes,
      stop: geometryAttributes,
      clipPath: geometryAttributes,
      mask: geometryAttributes,
      title: [],
      desc: [],
    },
    allowedSchemes: [],
    allowProtocolRelative: false,
    parser: { lowerCaseTags: false, lowerCaseAttributeNames: false },
    enforceHtmlBoundary: true,
  }).trim();

  if (!cleaned || /<(?:script|foreignObject|iframe|object|embed|image|use|a)\b/i.test(cleaned)) return null;
  if (/\b(?:href|src|style|on\w+)\s*=/i.test(cleaned)) return null;
  if (/url\((?!\s*#)|https?:|data:|javascript:/i.test(cleaned)) return null;
  return cleaned;
}
