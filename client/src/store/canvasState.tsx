
import {makeAutoObservable} from "mobx";

class CanvasState {
    canvas!: HTMLCanvasElement;

    undoList: string[] = []
    redoList: string[] = []
    socket!: WebSocket;
    sessionId: string = ""
    username = ""

    // размер холста — наблюдаемый, чтобы Canvas перерендерился при изменении
    width: number = 600
    height: number = 400


    constructor() {
        makeAutoObservable(this);
    }

    setCanvas(canvas: HTMLCanvasElement | null) {
        if (!canvas) {
            throw new Error('тих тих тих нету canvas 1234')
        }
        this.canvas = canvas;

    }

    setUsername(username: string) {
        this.username = username
    }

    setSocket(socket: WebSocket) {
        this.socket = socket
    }

    setSessionId(id: string) {
        this.sessionId = id
    }

    // лимиты разные по осям — у юзера экран в landscape, потолок выбран осознанно
    static MIN_SIZE = 50
    static MAX_WIDTH = 1820
    static MAX_HEIGHT = 700

    // Меняет размер холста, СОХРАНЯЯ пиксели рисунка как есть:
    // при увеличении новая область остаётся пустой (белой через CSS),
    // при уменьшении — лишнее обрезается. Без масштабирования => без искажений.
    setSize(width: number, height: number) {
        const w = Math.max(CanvasState.MIN_SIZE, Math.min(CanvasState.MAX_WIDTH, Math.floor(width)))
        const h = Math.max(CanvasState.MIN_SIZE, Math.min(CanvasState.MAX_HEIGHT, Math.floor(height)))
        if (w === this.width && h === this.height) return

        const prevData = this.canvas ? this.canvas.toDataURL() : null
        this.width = w
        this.height = h

        // canvas физически меняет размеры через React-проп width/height (это сбрасывает контекст),
        // поэтому на следующий тик перерисовываем сохранённое — в натуральном размере, в (0,0).
        if (prevData && this.canvas) {
            const img = new Image()
            img.src = prevData
            img.onload = () => {
                const ctx = this.canvas.getContext('2d')
                if (!ctx) return
                ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
                ctx.drawImage(img, 0, 0)
            }
        }
    }

    pushToUndo = (data: string) => {
        this.undoList.push(data)
    }

    pushToRedo = (data: string) => {
        this.redoList.push(data)
    }

    undo () {
        if (this.canvas !== null) {
            let ctx = this.canvas.getContext('2d')
            if (!ctx) {
                throw new Error('ctx подбери потерял гдето')
            }
            if (this.undoList.length > 0) {
                console.log(this.canvas.toDataURL())
                this.redoList.push(this.canvas.toDataURL())
                let dataUrl = this.undoList.pop()
                let img = new Image()
                if (dataUrl) {
                    img.src = dataUrl
                }
                img.onload = () => {
                    ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height)
                    ctx?.drawImage(img, 0, 0, this.canvas.width, this.canvas.height)
                }

            } else {
                ctx.clearRect(0, 0, this.canvas?.width, this.canvas?.height)
            }
        }


    }

    redo () {
        if (this.canvas !== null) {
            let ctx = this.canvas.getContext('2d')
            if (!ctx) {
                throw new Error('ctx подбери потерял гдето')
            }
            if (this.redoList.length > 0) {
                this.undoList.push(this.canvas.toDataURL())
                let dataUrl = this.redoList.pop()
                console.log(dataUrl)
                let img = new Image()
                if (dataUrl) {
                    img.src = dataUrl
                }
                img.onload = () => {
                    ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height)
                    ctx?.drawImage(img, 0, 0, this.canvas.width, this.canvas.height)
                }
            }
        }
    }
}

export default new CanvasState;
