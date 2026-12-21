process.env.DB_PATH=':memory:';process.env.PORT='3219';process.env.BASE_URL='http://localhost:3219';await import('./server.mjs')
setTimeout(async()=>{await import('./eval.mjs');process.exit()},300)
