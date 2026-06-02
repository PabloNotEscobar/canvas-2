const express = require('express')
const app = express()
const WSServer = require('express-ws')(app)
const cors = require('cors')
const aWss = WSServer.getWss()
const fs = require('fs')
const path = require('path')

const PORT = process.env.PORT || 5000

// в проде раздаём собранный React из ../client/build
const CLIENT_BUILD_DIR = path.resolve(__dirname, '..', 'client', 'build')
const FILES_DIR = path.resolve(__dirname, 'files')

// убедимся, что папка для картинок есть (после деплоя на голую VPS её может не быть)
if (!fs.existsSync(FILES_DIR)) {
    fs.mkdirSync(FILES_DIR, { recursive: true })
}

app.use(cors())
// base64-картинки весят сильно больше 100kb (дефолт express.json),
// без этого POST /image падает на больших холстах
app.use(express.json({ limit: '50mb' }))

app.ws('/', (ws, req) => {
    ws.on('message', (msg) => {
        msg = JSON.parse(msg)
        switch (msg.method) {
            case "connection":
                connectionHandler(ws, msg)
                break
            case "draw":
                broadcastConnection(ws, msg)
                break
            case "resize":
                broadcastConnection(ws, msg)
                break

        }
    })
})


app.post('/image', (req, res) => {
    try {
        const data = req.body.img.replace('data:image/png;base64,', '')
        fs.writeFileSync(path.resolve(FILES_DIR, `${req.query.id}.jpg`), data, "base64")
        return res.status(200).json({message: "Загружено"})
    } catch (e) {
        console.log(e)
        return res.status(500).json('error')
    }
})
app.get('/image', (req, res) => {
    try {
        const file = fs.readFileSync(path.resolve(FILES_DIR, `${req.query.id}.jpg`))
        const data = `data:image/png;base64,` + file.toString('base64')
        res.json(data)
    } catch (e) {
        console.log(e)
        return res.json('error')
    }
})

// раздача собранного фронта + SPA fallback для react-router
if (fs.existsSync(CLIENT_BUILD_DIR)) {
    app.use(express.static(CLIENT_BUILD_DIR))
    app.get(/^\/(?!image|ws).*/, (req, res) => {
        res.sendFile(path.join(CLIENT_BUILD_DIR, 'index.html'))
    })
} else {
    console.warn(`[warn] client build не найден в ${CLIENT_BUILD_DIR}. Выполни "npm run build" в корне.`)
}

app.listen(PORT, () => console.log(`server started at PORT ${PORT}`))


const connectionHandler = (ws, msg) => {
    ws.id = msg.id
    broadcastConnection(ws, msg)
}

const broadcastConnection = (ws, msg) => {
    aWss.clients.forEach(client => {
        if (client.id === msg.id) {
            client.send(JSON.stringify(msg))
        }
    })
}
