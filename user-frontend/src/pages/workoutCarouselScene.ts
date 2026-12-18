import type { WorkoutPreview } from './landingWorkoutPreviews'

const vertexSource = `
    attribute vec2 uv;
    uniform vec2 projection;
    uniform float angle;
    uniform float photoAspect;
    varying vec2 photoUV;

    void main() {
        const float radius = 4.5;
        const float width = 2.45;
        float across = (uv.x - 0.5) * width;
        float x = radius * sin(angle) + across * cos(angle);
        float y = (uv.y - 0.5) * width / photoAspect;
        float z = radius * cos(angle) - across * sin(angle);
        // World-space wave: moving through the ring changes each image's bend.
        z += sin(x * 3.5) * 0.1;
        gl_Position = vec4(x * projection.x, y * projection.y, z - 0.2, z);
        photoUV = uv;
    }
`

const fragmentSource = `
    precision mediump float;
    uniform sampler2D photo;
    uniform vec2 resolution;
    uniform vec2 mouse;
    uniform float lens;
    uniform float shade;
    varying vec2 photoUV;

    void main() {
        vec2 distanceToMouse = (gl_FragCoord.xy - mouse) / resolution.y;
        float distance = length(distanceToMouse);
        float strength = (1.0 - smoothstep(0.0, 0.24, distance)) * lens;
        vec2 offset = distanceToMouse / max(distance, 0.03) * strength * vec2(0.027, 0.039);
        vec3 color = texture2D(photo, photoUV).rgb;
        if (strength > 0.001) {
            color.r = texture2D(photo, photoUV + offset).r;
            color.b = texture2D(photo, photoUV - offset).b;
        }
        gl_FragColor = vec4(color * shade, 1.0);
    }
`

const turn = Math.PI * 2
const segments = 32

/** Image planes face the centre of a ring. Only the visible arc needs drawing. */
export function createWorkoutCarouselScene(
    canvas: HTMLCanvasElement,
    images: readonly WorkoutPreview[],
    invalidate: () => void,
    ready: () => void
) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true })
    if (!gl) return

    const compile = (type: number, source: string) => {
        const shader = gl.createShader(type)
        if (!shader) return null
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
        if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
        gl.deleteShader(shader)
        return null
    }
    const vertex = compile(gl.VERTEX_SHADER, vertexSource)
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource)
    const program = gl.createProgram()
    if (program && vertex && fragment) {
        gl.attachShader(program, vertex)
        gl.attachShader(program, fragment)
        gl.linkProgram(program)
    }
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
    if (!program || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program)
        return
    }

    const coordinates: number[] = []
    const faces: number[] = []
    for (let y = 0; y <= segments; y++) {
        for (let x = 0; x <= segments; x++) {
            coordinates.push(x / segments, y / segments)
            if (y === segments || x === segments) continue
            const start = y * (segments + 1) + x
            const next = start + segments + 1
            faces.push(start, start + 1, next, next, start + 1, next + 1)
        }
    }
    const vertices = gl.createBuffer()
    const indices = gl.createBuffer()
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(coordinates),
        gl.STATIC_DRAW
    )
    const uv = gl.getAttribLocation(program, 'uv')
    gl.enableVertexAttribArray(uv)
    gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
    gl.bufferData(
        gl.ELEMENT_ARRAY_BUFFER,
        new Uint16Array(faces),
        gl.STATIC_DRAW
    )
    gl.enable(gl.DEPTH_TEST)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.uniform1i(gl.getUniformLocation(program, 'photo'), 0)

    const projection = gl.getUniformLocation(program, 'projection')
    const resolution = gl.getUniformLocation(program, 'resolution')
    const mouse = gl.getUniformLocation(program, 'mouse')
    const lens = gl.getUniformLocation(program, 'lens')
    const angle = gl.getUniformLocation(program, 'angle')
    const photoAspect = gl.getUniformLocation(program, 'photoAspect')
    const shade = gl.getUniformLocation(program, 'shade')

    let disposed = false
    const textures: (WebGLTexture | undefined)[] = new Array(images.length)
    const requests = images.map((item, index) => {
        const image = new Image()
        image.onload = () => {
            if (disposed) return
            // Composite once so the landmarks share the photo's perspective and wave.
            const posedPhoto = document.createElement('canvas')
            posedPhoto.width = item.width
            posedPhoto.height = item.height
            const pose = posedPhoto.getContext('2d')
            if (pose) {
                pose.drawImage(image, 0, 0, item.width, item.height)
                pose.strokeStyle = '#f98b54'
                pose.lineWidth = 2.7
                pose.globalAlpha = 0.8
                item.connections.forEach(([a, b]) => {
                    pose.beginPath()
                    pose.moveTo(...item.points[a])
                    pose.lineTo(...item.points[b])
                    pose.stroke()
                })
                pose.globalAlpha = 1
                pose.fillStyle = '#f6f5f0'
                pose.strokeStyle = '#f46b36'
                pose.lineWidth = 3.5
                item.points.forEach(([x, y]) => {
                    pose.beginPath()
                    pose.arc(x, y, item.width / 220, 0, Math.PI * 2)
                    pose.fill()
                    pose.stroke()
                })
            }
            const texture = gl.createTexture()
            if (!texture) return
            textures[index] = texture
            gl.bindTexture(gl.TEXTURE_2D, texture)
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                pose ? posedPhoto : image
            )
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
            invalidate()
            if (index === 0) ready()
        }
        image.src = item.image
        return image
    })

    return {
        draw(
            position: number,
            pointerX: number,
            pointerY: number,
            strength: number
        ) {
            const { clientWidth: width, clientHeight: height } = canvas
            if (!width || !height) return
            const ratio = Math.min(window.devicePixelRatio || 1, 1.75)
            const pixelWidth = Math.round(width * ratio)
            const pixelHeight = Math.round(height * ratio)
            if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
                canvas.width = pixelWidth
                canvas.height = pixelHeight
            }
            gl.viewport(0, 0, pixelWidth, pixelHeight)
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
            const scale = Math.min(
                (height * 1.38) / width,
                Math.max(0.62, 0.88 - width / 4500)
            )
            gl.uniform2f(
                projection,
                (scale * 9) / 2.45,
                (((scale * 9) / 2.45) * width) / height
            )
            gl.uniform2f(resolution, pixelWidth, pixelHeight)
            gl.uniform2f(
                mouse,
                pointerX * ratio,
                pixelHeight - pointerY * ratio
            )
            gl.uniform1f(lens, strength)

            images.forEach((item, index) => {
                const texture = textures[index]
                const rotation = ((index - position) * turn) / images.length
                if (!texture || Math.cos(rotation) < 0.35) return
                gl.bindTexture(gl.TEXTURE_2D, texture)
                gl.uniform1f(angle, rotation)
                gl.uniform1f(photoAspect, item.width / item.height)
                gl.uniform1f(shade, 0.84 + 0.16 * Math.cos(rotation))
                gl.drawElements(
                    gl.TRIANGLES,
                    faces.length,
                    gl.UNSIGNED_SHORT,
                    0
                )
            })
        },
        destroy() {
            disposed = true
            requests.forEach((image) => {
                image.onload = null
            })
            textures.forEach((texture) => {
                if (texture) gl.deleteTexture(texture)
            })
            gl.deleteBuffer(vertices)
            gl.deleteBuffer(indices)
            gl.deleteProgram(program)
        },
    }
}
