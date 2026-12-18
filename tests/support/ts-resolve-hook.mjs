const RELATIVE = /^\.{1,2}\//;
const WITH_EXTENSION = /\.[cm]?[jt]s$/;

export async function resolve(specifier, context, next) {
  if (RELATIVE.test(specifier) && !WITH_EXTENSION.test(specifier)) {
    try {
      return await next(`${specifier}.ts`, context);
    } catch {
      return next(specifier, context);
    }
  }
  return next(specifier, context);
}
