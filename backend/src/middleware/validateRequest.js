import { ApiError } from "../utils/ApiError.js";

/** Validates and replaces req.body / req.query / req.params with parsed zod output. */
export function validateRequest(schemas) {
  return (req, _res, next) => {
    for (const part of ["params", "query", "body"]) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((i) => ({ path: [part, ...i.path].join("."), message: i.message }));
        return next(ApiError.badRequest(details[0]?.message ? `${details[0].path}: ${details[0].message}` : "Validation failed", details));
      }
      if (part === "query") {
        // req.query is a getter in Express 5-compatible setups; assign keys instead.
        Object.keys(req.query).forEach((k) => delete req.query[k]);
        Object.assign(req.query, result.data);
      } else {
        req[part] = result.data;
      }
    }
    return next();
  };
}
