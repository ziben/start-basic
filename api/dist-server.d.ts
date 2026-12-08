declare module '../dist/server/server.js' {
  const server: {
    fetch: (request: Request) => Response | Promise<Response>
  }
  export default server
}
