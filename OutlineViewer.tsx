import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { loadModel } from './modelStage'

const INK = 0x0a0a0a
// Seconds per full turn, and the elevation it holds, in radians.
const TURN = 24
const TILT = 0.16
// Narrow, so parallel edges stay near parallel, as on a technical drawing.
const FOV = 12
const STROKE = 0.7
// The boards carry most of the segments; at full ink they close into a black patch.
const FAINT = 0.2
const DENSE = ['board-edges', 'pi-edges', 'screen-edges']
// See-through parts, which must not hide the lines behind them.
const CLEAR = ['lid-faces', 'base-faces']

// Creases past this angle, in degrees, are already baked as edges by scripts/obj-to-glb.mjs.
const EDGE_ANGLE = 30

// A bend has no crease to bake, so its line is the edge where the surface turns away, which moves with the camera.
// Every smooth edge is sent with the far corner of each of its two faces, and shows only while both fall on the same side of it.
const contourVertex = /* glsl */ `
  attribute vec3 other;
  attribute vec3 left;
  attribute vec3 right;
  vec2 toScreen(vec3 p) {
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    return clip.xy / clip.w;
  }
  void main() {
    vec2 at = toScreen(position);
    vec2 along = toScreen(other) - at;
    vec2 across = vec2(-along.y, along.x);
    bool shown = dot(across, toScreen(left) - at) * dot(across, toScreen(right) - at) > 0.0;
    // Both ends agree, so a hidden edge leaves the frame whole.
    gl_Position = shown ? projectionMatrix * modelViewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  }
`
const contourFragment = /* glsl */ `
  uniform vec3 color;
  uniform float opacity;
  void main() {
    gl_FragColor = vec4(color, opacity);
    #include <colorspace_fragment>
  }
`

function contourGeometry(faces: THREE.BufferGeometry) {
  const position = faces.getAttribute('position')
  const index = faces.getIndex()
  const count = index ? index.count : position.count
  type Edge = { a: THREE.Vector3; b: THREE.Vector3; far: THREE.Vector3[]; normals: THREE.Vector3[] }
  const edges = new Map<string, Edge>()
  for (let i = 0; i < count; i += 3) {
    const corners = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k))
    const normal = new THREE.Triangle(corners[0], corners[1], corners[2]).getNormal(new THREE.Vector3())
    for (let k = 0; k < 3; k++) {
      const a = corners[k]
      const b = corners[(k + 1) % 3]
      // By place, not by index: the faces are split wherever their normals differ.
      const key = [a.toArray().join(), b.toArray().join()].sort().join('|')
      const edge = edges.get(key) ?? { a, b, far: [], normals: [] }
      edge.far.push(corners[(k + 2) % 3])
      edge.normals.push(normal)
      edges.set(key, edge)
    }
  }
  const crease = Math.cos(THREE.MathUtils.degToRad(EDGE_ANGLE))
  const data = { position: [] as number[], other: [] as number[], left: [] as number[], right: [] as number[] }
  for (const { a, b, far, normals } of edges.values()) {
    if (far.length !== 2 || normals[0].dot(normals[1]) <= crease) continue
    data.position.push(...a, ...b)
    data.other.push(...b, ...a)
    data.left.push(...far[0], ...far[0])
    data.right.push(...far[1], ...far[1])
  }
  const geometry = new THREE.BufferGeometry()
  for (const [name, values] of Object.entries(data)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3))
  return geometry
}

const NO_INSET = [0, 0] as const
// Drawn but left out of the framing, so it can run past the edges.
const SETTING = 'setting'

// Bounds in the frame, as shares of its width and height.
export type Mark = { left: number; top: number; width: number; height: number }

function place(node: THREE.Object3D, camera: THREE.Camera): Mark {
  const bounds = new THREE.Box2()
  const point = new THREE.Vector3()
  node.updateWorldMatrix(true, true)
  node.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    const position = child.geometry.getAttribute('position')
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld).project(camera)
      bounds.expandByPoint(new THREE.Vector2((point.x + 1) / 2, (1 - point.y) / 2))
    }
  })
  const size = bounds.getSize(new THREE.Vector2())
  return { left: bounds.min.x, top: bounds.min.y, width: size.x, height: size.y }
}

// The model as ink lines for a light page, turning on its own unless told not to, and deaf to the pointer, so it can sit inside a link.
// model: a GLB's address, or a builder whose pieces are named as in one, with clear, dense or a fill colour in their userData.
// inset: CSS px kept clear at each side and at top and bottom. A node named SETTING is what stands behind the model.
// marked: node whose place in the frame goes to onMark whenever the frame changes; meant for a model that holds still.
// start: angle the turn begins at, or holds when not turning, in radians. margin: air around the model at the widest point of the turn.
export default function OutlineViewer({
  model: source,
  start = -0.25,
  margin = 1.35,
  inset = NO_INSET,
  turning = true,
  marked,
  onMark,
  onReady,
  className = '',
}: {
  model: string | (() => THREE.Object3D)
  start?: number
  margin?: number
  inset?: readonly [number, number]
  turning?: boolean
  marked?: string
  onMark?: (at: Mark) => void
  onReady?: () => void
  className?: string
}) {
  const mountRef = useRef<HTMLDivElement>(null)
  const readyRef = useRef(onReady)
  const markRef = useRef(onMark)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    readyRef.current = onReady
    markRef.current = onMark
  }, [onReady, onMark])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    mount.appendChild(renderer.domElement)

    const still = !turning || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 500)
    const pivot = new THREE.Group()
    scene.add(pivot)

    const line = (opacity: number) => new THREE.LineBasicMaterial({ color: INK, opacity, transparent: true })
    const materials = {
      // Depth only: hides the lines behind a solid part and lets the page show through.
      solid: new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      edge: line(STROKE),
      dense: line(FAINT),
      contour: new THREE.ShaderMaterial({
        uniforms: { color: { value: new THREE.Color(INK) }, opacity: { value: STROKE } },
        vertexShader: contourVertex,
        fragmentShader: contourFragment,
        transparent: true,
      }),
    }

    // Lit from the upper left, enough to tell the sides of a filled piece apart and no more.
    const sun = new THREE.DirectionalLight(0xffffff, Math.PI * 0.38)
    sun.position.set(-0.5, 1, 0.8)
    scene.add(new THREE.AmbientLight(0xffffff, Math.PI * 0.72), sun)
    const fills = new Map<string, THREE.Material>()
    const fill = (color: string) => {
      let found = fills.get(color)
      if (!found) {
        found = new THREE.MeshLambertMaterial({ color, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
        fills.set(color, found)
      }
      return found
    }

    const span = { width: 0, height: 0 }
    let azimuth = start
    let frame = 0
    let last = 0
    const draw = () => {
      pivot.rotation.y = -azimuth
      renderer.render(scene, camera)
    }
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      const reach = (margin * h * Math.max(span.height / (h - 2 * inset[1]), span.width / (w - 2 * inset[0]))) / (2 * Math.tan((Math.PI * FOV) / 360))
      // Perspective enlarges the side of the turn nearest the camera.
      const dist = reach + span.width / 6
      camera.position.set(0, Math.sin(TILT) * dist, Math.cos(TILT) * dist)
      camera.lookAt(0, 0, 0)
      draw()
      const target = marked && pivot.getObjectByName(marked)
      if (target) markRef.current?.(place(target, camera))
    }
    const tick = (now: number) => {
      azimuth += (Math.min(now - last, 100) / 1000) * ((2 * Math.PI) / TURN)
      last = now
      draw()
      frame = requestAnimationFrame(tick)
    }
    const ro = new ResizeObserver(resize)
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry.isIntersecting && !still) {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    })

    let disposed = false
    const contours: THREE.BufferGeometry[] = []
    const loading = typeof source === 'string' ? loadModel(source) : Promise.resolve(source())
    loading.then(
      (model) => {
        if (disposed) return
        const faces: THREE.Mesh[] = []
        model.traverse((node) => {
          if (node instanceof THREE.LineSegments) node.material = DENSE.includes(node.name) || node.userData.dense ? materials.dense : materials.edge
          else if (node instanceof THREE.Mesh) {
            const part = node.name.endsWith('-faces')
            node.material = node.userData.fill ? fill(node.userData.fill) : materials.solid
            node.renderOrder = -1
            // The rest are the engravings, drawn by their outline alone, and the knob's hull for the dark viewers.
            node.visible = part && !CLEAR.includes(node.name) && !node.userData.clear
            if (part && !node.userData.dense && !DENSE.includes(node.name.replace('faces', 'edges'))) faces.push(node)
          }
        })
        for (const node of faces) {
          const contour = new THREE.LineSegments(contourGeometry(node.geometry), materials.contour)
          node.updateMatrix()
          contour.applyMatrix4(node.matrix)
          // Beside the faces, not inside them, or the clear parts would hide their own.
          node.parent?.add(contour)
          contours.push(contour.geometry)
        }
        model.updateMatrixWorld(true)
        const setting = model.getObjectByName(SETTING)
        setting?.removeFromParent()
        const box = new THREE.Box3().setFromObject(model)
        if (setting) model.add(setting)
        const size = box.getSize(new THREE.Vector3())
        model.position.sub(box.getCenter(new THREE.Vector3()))
        pivot.add(model)
        // A turn sweeps the diagonal; a held model only needs what it shows from there.
        const [cos, sin] = [Math.abs(Math.cos(start)), Math.abs(Math.sin(start))]
        span.width = turning ? Math.hypot(size.x, size.z) : size.x * cos + size.z * sin
        const deep = turning ? span.width : size.x * sin + size.z * cos
        span.height = size.y * Math.cos(TILT) + deep * Math.sin(TILT)
        ro.observe(mount)
        io.observe(mount)
        setReady(true)
        readyRef.current?.()
      },
      (err) => console.error(err),
    )

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      ro.disconnect()
      io.disconnect()
      for (const geometry of contours) geometry.dispose()
      for (const material of [...Object.values(materials), ...fills.values()]) material.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [source, start, margin, inset, turning, marked])

  return (
    <div
      ref={mountRef}
      aria-hidden
      className={`${className} pointer-events-none [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full`}
      style={{ opacity: ready ? 1 : 0, transition: 'opacity 0.8s ease' }}
    />
  )
}
