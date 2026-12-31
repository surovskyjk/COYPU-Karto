// Asset imports resolved by Vite
declare module "*.svg?url" {
  const url: string;
  export default url;
}

declare module "*.svg?raw" {
  const markup: string;
  export default markup;
}
