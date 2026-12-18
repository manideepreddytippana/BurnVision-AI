import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const recordingPath = process.argv[2]
if (!recordingPath) {
    console.error('Usage: npm run replay:posture -- <recording.json>')
    process.exitCode = 1
} else {
    try {
        const recording = JSON.parse((await readFile(recordingPath, 'utf8')).replace(/^\uFEFF/, ''))
        const bundle = await build({
            entryPoints: [fileURLToPath(new URL('../src/lib/postureReplay.ts', import.meta.url))],
            bundle: true,
            platform: 'node',
            format: 'esm',
            write: false,
        })
        const { replayPosture } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
        process.stdout.write(JSON.stringify(replayPosture(recording), null, 2) + '\n')
    } catch (error) {
        console.error(error instanceof Error ? error.message : error)
        process.exitCode = 1
    }
}
