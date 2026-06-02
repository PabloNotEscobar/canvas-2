
import {makeAutoObservable} from "mobx";

// Запись в истории: пиксели + размер холста на момент снапшота.
// Без размера undo после ресайза натягивал бы старый рисунок на новый холст и искажал его.
type Snapshot = { data: string; width: number; height: number }

class CanvasState {
    canvas!: HTMLCanvasElement;

    undoList: Snapshot[] = []
    redoList: Snapshot[] = []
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
    // broadcast=false используем при получении ресайза от другого клиента — чтобы не зациклить.
    setSize(width: number, height: number, broadcast: boolean = true) {
        const w = Math.max(CanvasState.MIN_SIZE, Math.min(CanvasState.MAX_WIDTH, Math.floor(width)))
        const h = Math.max(CanvasState.MIN_SIZE, Math.min(CanvasState.MAX_HEIGHT, Math.floor(height)))
        if (w === this.width && h === this.height) return

        if (broadcast && this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({
                method: 'resize',
                id: this.sessionId,
                width: w,
                height: h,
            }))
        }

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
        this.undoList.push({ data, width: this.width, height: this.height })
    }

    pushToRedo = (data: string) => {
        this.redoList.push({ data, width: this.width, height: this.height })
    }

    // Восстанавливает снапшот: при необходимости меняет размер холста,
    // потом рисует пиксели в натуральном размере (без stretch — иначе искажения).
    private applySnapshot(snap: Snapshot) {
        if (!this.canvas) return
        const sizeChanged = snap.width !== this.width || snap.height !== this.height
        if (sizeChanged) {
            this.width = snap.width
            this.height = snap.height
        }
        const img = new Image()
        img.src = snap.data
        img.onload = () => {
            const ctx = this.canvas.getContext('2d')
            if (!ctx) return
            ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
            ctx.drawImage(img, 0, 0)
        }
    }

    undo () {
        if (this.canvas !== null) {
            let ctx = this.canvas.getContext('2d')
            if (!ctx) {
                throw new Error('ctx подбери потерял гдето')
            }
            if (this.undoList.length > 0) {
                // Текущее состояние → в redo, чтобы можно было вернуться.
                this.redoList.push({
                    data: this.canvas.toDataURL(),
                    width: this.width,
                    height: this.height,
                })
                const prev = this.undoList.pop()!
                this.applySnapshot(prev)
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
                this.undoList.push({
                    data: this.canvas.toDataURL(),
                    width: this.width,
                    height: this.height,
                })
                const next = this.redoList.pop()!
                this.applySnapshot(next)
            }
        }
    }
}

export default new CanvasState;
