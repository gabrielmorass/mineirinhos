// O esbuild importa .css como texto (loader "text"), para colocar no shadow root da tela da Lina.
declare module '*.css' {
  const css: string;
  export default css;
}
