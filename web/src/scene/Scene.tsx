import { Suspense, useMemo, useRef, useEffect, type MutableRefObject } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { EffectComposer, Bloom, DepthOfField, SMAA, ToneMapping } from '@react-three/postprocessing'
import { SMAAPreset, ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import Env from './Env'
import { FOCUS_POINTS, FRAMES_PER_NODE } from '../data/focusPoints'

const DRACO_PATH = `${import.meta.env.BASE_URL}draco/`
const LOD1_MODEL_URL = `${import.meta.env.BASE_URL}models/me.glb`
const LOD0_MODEL_URL = `${import.meta.env.BASE_URL}models/me-lod0.glb`

useGLTF.preload(LOD1_MODEL_URL, DRACO_PATH)

// 聚焦锚点（glb 内 focus-* 空对象），顺序对应履历节点；名单是唯一真源，见 data/focusPoints.ts
const POINTS = FOCUS_POINTS as readonly string[]
const M = POINTS.length // 时间轴节点数（= 履历条数），从名单推导，不写死
const RESUME_FRAMES = M * FRAMES_PER_NODE // 履历区帧数：每节点 FRAMES_PER_NODE 帧（节点 k → 第 k·50 帧）
const WORKS_ENTRANCE = 50 // 作品区"入场"（画廊屏幕从底部滑入覆盖）占的帧数
const FPS = 24 // 所有 clip @24fps 共享时间轴；相机动画总帧数运行时从 CameraAction clip 读（见 totalFrames）
const NODE_LINE = 0.3 // 节点"终点"参考线：条目顶部到达视口该高度(从上 30%)时锁定为该节点

// Distance hysteresis thresholds (world units) for LOD1 (38k) <-> LOD0 (140k + 29x29 HD stickers)
// Hero ≈ 9.3m, Close-up Stickers ≈ 2.23m, Works ≈ 9.5m
const LOD0_ENTER_DIST = 5.6
const LOD0_EXIT_DIST = 6.4

function configureTexture(tex: THREE.Texture | null | undefined, maxAniso: number) {
  if (!tex) return
  tex.anisotropy = maxAniso
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
}

function upgradeMeshMaterial(mesh: THREE.Mesh, maxAniso: number, isLod0: boolean) {
  const isSticker = /^sticker/i.test(mesh.name)
  mesh.castShadow = !isSticker
  mesh.receiveShadow = true

  const upgradeOne = (src: THREE.Material | null | undefined): THREE.Material => {
    if (!src) return src as unknown as THREE.Material
    const std = src as THREE.MeshStandardMaterial
    for (const tex of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap]) {
      configureTexture(tex, maxAniso)
    }

    if (isSticker) {
      // Glossy laminated vinyl 3D sticker material + depthWrite=true (via alphaTest) so
      // DepthOfField locks focus onto the sticker cleanly instead of blurring it.
      const mat = new THREE.MeshPhysicalMaterial({
        name: std.name,
        map: std.map ?? null,
        color: new THREE.Color('#ffffff'),
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.07,
        ior: 1.52,
        reflectivity: 0.92,
        specularIntensity: 1.25,
        envMapIntensity: 1.5,
        transparent: true,
        alphaTest: 0.12,
        depthWrite: true,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1.5,
        polygonOffsetUnits: -1.5,
      })
      std.dispose()
      return mat
    }

    // Bust physical material: R channel of roughnessMap encodes per-region clearcoat
    // (wet eyes=1.0, silky hair=0.38, satin skin=0.30, matte black cotton shirt=0.0).
    const mat = new THREE.MeshPhysicalMaterial({
      name: std.name,
      map: std.map ?? null,
      normalMap: std.normalMap ?? null,
      normalScale: new THREE.Vector2(isLod0 ? 0.44 : 0.38, isLod0 ? 0.44 : 0.38),
      roughnessMap: std.roughnessMap ?? null,
      metalnessMap: std.metalnessMap ?? null,
      clearcoatMap: std.roughnessMap ?? null,
      roughness: 1.0,
      metalness: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.13,
      ior: 1.48,
      specularIntensity: 1.1,
      specularColor: new THREE.Color('#fff7ee'),
      sheen: 0.3,
      sheenRoughness: 0.56,
      sheenColor: new THREE.Color('#ffe4cf'),
      envMapIntensity: 1.28,
      side: THREE.DoubleSide,
    })
    std.dispose()
    return mat
  }

  if (Array.isArray(mesh.material)) {
    mesh.material = mesh.material.map(upgradeOne)
  } else if (mesh.material) {
    mesh.material = upgradeOne(mesh.material)
  }
}

// Clean procedural studio gradient dome with subtle backlight halo and dithering (zero banding or pixelation).
function StudioBackdrop() {
  const uniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color('#0f1624') },
      uMid: { value: new THREE.Color('#1f2f44') },
      uBottom: { value: new THREE.Color('#2c3342') },
      uGlow: { value: new THREE.Color('#3b516b') },
    }),
    []
  )

  return (
    <mesh scale={120} renderOrder={-1}>
      <sphereGeometry args={[1, 48, 32]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        toneMapped={false}
        uniforms={uniforms}
        vertexShader={/* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={/* glsl */ `
          uniform vec3 uTop;
          uniform vec3 uMid;
          uniform vec3 uBottom;
          uniform vec3 uGlow;
          varying vec3 vDir;

          float hash12(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * 0.1031);
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.x + p3.y) * p3.z);
          }

          void main() {
            vec3 d = normalize(vDir);
            // Smooth vertical studio sweep stretched for the narrow ~23° telephoto FOV
            float y = clamp(d.y * 1.45 + 0.45, 0.0, 1.0);
            vec3 col = mix(uBottom, uMid, smoothstep(0.0, 0.52, y));
            col = mix(col, uTop, smoothstep(0.45, 1.0, y));

            // Soft studio backdrop halo behind the character (-Z) so dark hair & shirt pop cleanly
            vec3 haloDir = normalize(vec3(0.0, 0.06, -1.0));
            float halo = pow(max(dot(d, haloDir), 0.0), 6.0);
            col = mix(col, uGlow, halo * 0.58);

            // Subtle triangular dither to eliminate 8-bit gradient banding
            float dither = (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
            gl_FragColor = vec4(col + dither, 1.0);
          }
        `}
      />
    </mesh>
  )
}

// Sculpted studio 3-point + rim + interactive cursor specular glint lighting.
function Lights({ glintPosRef }: { glintPosRef: MutableRefObject<THREE.Vector3> }) {
  const c = {
    envIntensity: 1.15,
    hemiIntensity: 0.52,
    hemiSky: '#dceaff',
    hemiGround: '#1d2433',
    keyIntensity: 2.45,
    keyColor: '#fff1e0',
    keyPos: [4.5, 7.2, 5.4] as [number, number, number],
    rimIntensity: 2.35,
    rimColor: '#8ec5ff',
    rimPos: [-5.5, 4.6, -4.4] as [number, number, number],
    kickerIntensity: 1.15,
    kickerColor: '#ffcaa0',
    kickerPos: [4.8, 2.8, -4.0] as [number, number, number],
    fillIntensity: 0.48,
    fillColor: '#d8e8ff',
    fillPos: [-3.6, 1.8, 4.6] as [number, number, number],
  }

  const glintRef = useRef<THREE.PointLight>(null)
  useFrame(() => {
    if (glintRef.current) {
      glintRef.current.position.copy(glintPosRef.current)
    }
  })

  return (
    <>
      <Env intensity={c.envIntensity} />
      <hemisphereLight args={[c.hemiSky, c.hemiGround, c.hemiIntensity]} />
      <directionalLight
        position={c.keyPos}
        intensity={c.keyIntensity}
        color={c.keyColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={2}
        shadow-camera-far={18}
        shadow-camera-left={-3.2}
        shadow-camera-right={3.2}
        shadow-camera-top={3.8}
        shadow-camera-bottom={-2.6}
        shadow-bias={-0.00025}
        shadow-normalBias={0.018}
      />
      <directionalLight position={c.rimPos} intensity={c.rimIntensity} color={c.rimColor} />
      <directionalLight position={c.kickerPos} intensity={c.kickerIntensity} color={c.kickerColor} />
      <directionalLight position={c.fillPos} intensity={c.fillIntensity} color={c.fillColor} />
      <pointLight
        ref={glintRef}
        position={[0.6, 1.8, 3.2]}
        intensity={0.85}
        distance={9}
        decay={2}
        color="#fff6eb"
      />
    </>
  )
}

// me.glb (LOD1 fast-boot) + async me-lod0.glb (LOD0 140k + 29x29 HD stickers + 2K PBR maps)
// Distance-switched LOD with hysteresis, scroll-driven CameraAction, auto-focus DoF, and cursor glint.
function Man2({
  focusRef,
  frameRef,
  dofBokehRef,
  dofRangeRef,
  glintPosRef,
}: {
  focusRef: MutableRefObject<THREE.Vector3>
  frameRef: MutableRefObject<number>
  dofBokehRef: MutableRefObject<number>
  dofRangeRef: MutableRefObject<number>
  glintPosRef: MutableRefObject<THREE.Vector3>
}) {
  const posX = 0
  const posY = 0.4
  const posZ = -0.7
  const scale = 2.25
  const rotationY = 0

  // mobilePullback：移动端相机沿「焦点→相机」方向拉远的倍率（1 = 不变，1.2 = 远 20%）
  // mobileTimelineShift：移动端「时间轴阶段」相机水平位移，单位=视距占比（正=左移，负=右移，0=关）
  const cam = {
    damping: 0.1,
    dwell: 0.35,
    parallax: 4,
    parallaxEase: 0.1,
    mobilePullback: 1.2,
    mobileTimelineShift: 0.12,
  }

  const eye = {
    enabled: true,
    gain: 3,
    maxYaw: 15,
    maxPitch: 8,
    invertX: false,
    invertY: false,
    smooth: 0.44,
    crossEye: 45,
    crossRadius: 0.25,
  }

  const get = useThree((s) => s.get)
  const gl = useThree((s) => s.gl)
  const { scene, animations } = useGLTF(LOD1_MODEL_URL, DRACO_PATH)

  // Clone base LOD1 scene, upgrade all materials to shiny MeshPhysicalMaterial, collect rig nodes
  const {
    model,
    faceNode,
    lod1Meshes,
    lod1FaceMat,
    lod1StickerMats,
    eyes,
    points,
    startPoint,
    glbCam,
    focusNode,
    dof,
  } = useMemo(() => {
    const clone = scene.clone(true)
    const maxAniso = Math.min(16, gl.capabilities.getMaxAnisotropy())
    const eyes: any[] = []
    const pmap: Record<string, any> = {}
    const lod1Meshes: THREE.Mesh[] = []
    const lod1StickerMats: Record<string, THREE.MeshPhysicalMaterial> = {}
    let lod1FaceMat: THREE.MeshPhysicalMaterial | null = null
    let faceNode: THREE.Object3D | null = null
    let startPoint: any = null
    let glbCam: any = null
    let focusNode: any = null

    clone.traverse((o: any) => {
      if (o.name === 'face') faceNode = o
      if (o.isMesh) {
        upgradeMeshMaterial(o as THREE.Mesh, maxAniso, false)
        lod1Meshes.push(o as THREE.Mesh)
        const mat = Array.isArray(o.material) ? o.material[0] : o.material
        if (/^sticker\d+$/i.test(o.name)) {
          lod1StickerMats[o.name.toLowerCase()] = mat as THREE.MeshPhysicalMaterial
        } else if (!/eye/i.test(o.name)) {
          lod1FaceMat = mat as THREE.MeshPhysicalMaterial
        }
      }
      if (o.isCamera) glbCam = o
      // 首页锚点：兼容旧名 focus-start 与 intro3d 统一命名 focus-0
      if (o.name === 'focus-start' || o.name === 'focus-0') startPoint = o
      if (o.name === 'focus-works') focusNode = o
      if (POINTS.includes(o.name)) pmap[o.name] = o
      if (/eye/i.test(o.name)) {
        if (o.isMesh) {
          o.geometry.computeVertexNormals()
          const mats = Array.isArray(o.material) ? o.material : [o.material]
          mats.forEach((m: any) => {
            m.flatShading = false
            m.needsUpdate = true
          })
        }
        eyes.push({ obj: o, base: o.quaternion.clone(), x: o.position.x })
      }
    })

    if (eyes.length > 1) {
      const xs = eyes.map((e) => e.x)
      const mid = (Math.min(...xs) + Math.max(...xs)) / 2
      eyes.forEach((e) => {
        e.sx = e.x < mid ? -1 : 1
      })
    } else {
      eyes.forEach((e) => (e.sx = 0))
    }

    const pts = POINTS.map((n) => pmap[n] || null)
    const works = focusNode || pts[pts.length - 1] || null
    const start = startPoint || pts[0] || null
    const ud = (o: any): any => o?.userData ?? {}
    const hasDofParams = [...pts, start, works].some((o) => ud(o).dofBokeh !== undefined)
    const effBokeh = (o: any): number => (ud(o).dofEnabled === false ? 0 : (ud(o).dofBokeh ?? 0))
    const effRange = (o: any): number => ud(o).dofFocusRange ?? 0

    return {
      model: clone,
      faceNode: faceNode as THREE.Object3D | null,
      lod1Meshes,
      lod1FaceMat: lod1FaceMat as THREE.MeshPhysicalMaterial | null,
      lod1StickerMats,
      eyes,
      points: pts,
      startPoint: start,
      glbCam,
      focusNode: works,
      dof: {
        has: hasDofParams,
        bokeh: pts.map(effBokeh),
        range: pts.map(effRange),
        startBokeh: effBokeh(start),
        startRange: effRange(start),
        worksBokeh: effBokeh(works),
        worksRange: effRange(works),
      },
    }
  }, [scene, gl])

  // Async background streaming of LOD0 (140k bilateral-smoothed bust + 29x29 curved HD stickers + 2K PBR maps).
  // Attached under the animated `faceNode` so faceAction rotation drives both LOD tiers in lockstep.
  const lod0GroupRef = useRef<THREE.Group | null>(null)
  const lod0ActiveRef = useRef(false)

  useEffect(() => {
    if (!faceNode) return
    let cancelled = false

    const loader = new GLTFLoader()
    const draco = new DRACOLoader()
    draco.setDecoderPath(DRACO_PATH)
    loader.setDRACOLoader(draco)

    loader.load(
      LOD0_MODEL_URL,
      (gltf) => {
        if (cancelled) {
          draco.dispose()
          return
        }
        const maxAniso = Math.min(16, gl.capabilities.getMaxAnisotropy())
        const hdGroup = new THREE.Group()
        hdGroup.name = 'lod0_hd_root'
        hdGroup.visible = false

        const hdRoot = gltf.scene
        let hdFaceMat: THREE.MeshPhysicalMaterial | null = null
        const hdStickerMats: Record<string, THREE.MeshPhysicalMaterial> = {}

        hdRoot.traverse((o: any) => {
          if (!o.isMesh) return
          upgradeMeshMaterial(o as THREE.Mesh, maxAniso, true)
          const mat = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshPhysicalMaterial

          // Pre-upload every HD texture to GPU so switching LOD0 <-> LOD1 has zero frame stutter
          for (const tex of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.clearcoatMap]) {
            if (tex) gl.initTexture(tex)
          }

          const stMatch = /^sticker(\d+)/i.exec(o.name)
          if (stMatch) {
            hdStickerMats[`sticker${stMatch[1]}`] = mat
          } else {
            hdFaceMat = mat
          }
        })

        // Immediately upgrade LOD1's textures to the crisp 2K face maps & 576px HD stickers so
        // even wide Hero/Works views (rendered with lightweight 38k LOD1 geometry) are razor-sharp.
        if (lod1FaceMat && hdFaceMat) {
          const fm = hdFaceMat as THREE.MeshPhysicalMaterial
          lod1FaceMat.map = fm.map
          lod1FaceMat.normalMap = fm.normalMap
          lod1FaceMat.roughnessMap = fm.roughnessMap
          lod1FaceMat.metalnessMap = fm.metalnessMap
          lod1FaceMat.clearcoatMap = fm.clearcoatMap
          lod1FaceMat.needsUpdate = true
        }
        for (const key of Object.keys(lod1StickerMats)) {
          const dst = lod1StickerMats[key]
          const src = hdStickerMats[key]
          if (dst && src && src.map) {
            dst.map = src.map
            dst.needsUpdate = true
          }
        }

        hdGroup.add(hdRoot)
        // Attach as sibling of faceNode so hiding LOD1's `face` Mesh never hides LOD0 children.
        // Transform is synced to faceNode every frame in useFrame.
        const mountParent = faceNode.parent ?? model
        hdGroup.position.copy(faceNode.position)
        hdGroup.quaternion.copy(faceNode.quaternion)
        hdGroup.scale.copy(faceNode.scale)
        mountParent.add(hdGroup)
        lod0GroupRef.current = hdGroup
        lod0ActiveRef.current = false
        draco.dispose()
      },
      undefined,
      () => {
        draco.dispose()
      }
    )

    return () => {
      cancelled = true
      if (lod0GroupRef.current) {
        lod0GroupRef.current.parent?.remove(lod0GroupRef.current)
        lod0GroupRef.current.traverse((o: any) => {
          if (o.isMesh) {
            o.geometry?.dispose?.()
            const mats = Array.isArray(o.material) ? o.material : [o.material]
            mats.forEach((m: any) => m?.dispose?.())
          }
        })
        lod0GroupRef.current = null
      }
      draco.dispose()
    }
  }, [model, faceNode, gl, lod1FaceMat, lod1StickerMats])

  // 相机动画总帧数：从 CameraAction clip 读（回退到最长 clip / 默认履历+入场+横移），不写死。
  const totalFrames = useMemo(() => {
    const clips: any[] = animations || []
    const camClip = clips.find((c: any) => c.name === 'CameraAction')
    const clip = camClip || (clips.length ? clips.reduce((a, b) => (b.duration > a.duration ? b : a)) : null)
    return clip ? Math.round(clip.duration * FPS) : RESUME_FRAMES + 2 * WORKS_ENTRANCE
  }, [animations])

  // 动画混合器：把全部 clip（faceAction + CameraAction）都挂上，逐帧设 time + update(0) 擦除
  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model])
  const actions = useRef<any[]>([])
  useEffect(() => {
    if (!animations || animations.length === 0) return
    mixer.stopAllAction()
    actions.current = animations.map((clip) => {
      const a = mixer.clipAction(clip)
      a.play()
      a.paused = true
      return { action: a, duration: clip.duration }
    })
    return () => {
      mixer.stopAllAction()
      actions.current = []
    }
  }, [mixer, animations])

  // window 级鼠标输入（smouse 为缓动后的值）
  const mouse = useRef({ x: 0, y: 0 })
  const smouse = useRef({ x: 0, y: 0 })
  const layoutRef = useRef({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 800,
    tops: null as number[] | null,
    galleryTop: null as number | null,
    galleryRange: 0,
  })

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const { vw, vh } = layoutRef.current
      mouse.current.x = (e.clientX / vw) * 2 - 1
      mouse.current.y = -((e.clientY / vh) * 2 - 1)
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  const isMobile = useRef(
    typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches === true || window.innerWidth <= 640)
  )

  useEffect(() => {
    const measure = () => {
      const vw = window.innerWidth || 1
      const vh = window.innerHeight || 1
      const sy = window.scrollY
      isMobile.current = window.matchMedia?.('(pointer: coarse)').matches === true || vw <= 640
      const els = POINTS.map((n) => document.querySelector(`[data-point="${n}"]`))
      const tops =
        els.length === M && els.every(Boolean)
          ? els.map((el) => (el as HTMLElement).getBoundingClientRect().top + sy)
          : null
      const gal = document.querySelector('.wk-gallery') as HTMLElement | null
      const galleryTop = gal ? gal.getBoundingClientRect().top + sy : null
      const galleryRange = gal ? Math.max(0, gal.offsetHeight - vh) : 0
      layoutRef.current = { vw, vh, tops, galleryTop, galleryRange }
    }

    measure()
    const rafId = requestAnimationFrame(measure)
    window.addEventListener('resize', measure, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (ro) {
      ro.observe(document.body)
      const gal = document.querySelector('.wk-gallery')
      if (gal) ro.observe(gal)
    }
    document.fonts?.ready.then(measure).catch(() => {})

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', measure)
      ro?.disconnect()
    }
  }, [])

  // 复用对象，避免每帧分配
  const frameSmooth = useRef(0)
  const posA = useRef(new THREE.Vector3())
  const posB = useRef(new THREE.Vector3())

  const tmpEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))
  const tmpQuat = useRef(new THREE.Quaternion())
  const desiredQuat = useRef(new THREE.Quaternion())
  const tmpVec = useRef(new THREE.Vector3())

  // 拷贝 glb 相机世界变换用
  const camPos = useRef(new THREE.Vector3())
  const camQuat = useRef(new THREE.Quaternion())
  const camScl = useRef(new THREE.Vector3())
  const paraEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))
  const paraQuat = useRef(new THREE.Quaternion())

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const a = 1 - Math.pow(cam.damping, dt)
    const { vw, vh, tops, galleryTop, galleryRange } = layoutRef.current
    const scrollY = window.scrollY

    // 1) 滚动进度 → 连续节点索引 s
    const d = THREE.MathUtils.clamp(cam.dwell, 0, 0.49)
    const dwell = (t: number) => {
      if (d <= 0) return t
      if (t < d) return 0
      if (t > 1 - d) return 1
      return THREE.MathUtils.smoothstep((t - d) / (1 - 2 * d), 0, 1)
    }
    let sTarget = THREE.MathUtils.clamp(frameSmooth.current / FRAMES_PER_NODE - 1, -1, M - 1)
    if (tops && tops.length === M) {
      const refLine = scrollY + vh * NODE_LINE
      if (refLine <= tops[0]) {
        const heroScroll = Math.max(1, tops[0] - vh * NODE_LINE)
        sTarget = -1 + dwell(THREE.MathUtils.clamp(scrollY / heroScroll, 0, 1))
      } else if (refLine >= tops[M - 1]) {
        sTarget = M - 1
      } else {
        for (let i = 0; i < M - 1; i++) {
          if (refLine <= tops[i + 1]) {
            const t = (refLine - tops[i]) / Math.max(1, tops[i + 1] - tops[i])
            sTarget = i + dwell(t)
            break
          }
        }
      }
    }

    // 2) 帧驱动
    let frameTarget = THREE.MathUtils.clamp((sTarget + 1) * FRAMES_PER_NODE, 0, RESUME_FRAMES)
    let inWorks = false
    if (galleryTop !== null) {
      const rectTop = galleryTop - scrollY
      if (rectTop < vh) {
        inWorks = true
        const entranceEnd = Math.min(RESUME_FRAMES + WORKS_ENTRANCE, totalFrames)
        if (rectTop > 0) {
          const pA = THREE.MathUtils.clamp(1 - rectTop / vh, 0, 1)
          frameTarget = RESUME_FRAMES + (entranceEnd - RESUME_FRAMES) * pA
        } else {
          const scrolled = THREE.MathUtils.clamp(-rectTop, 0, galleryRange)
          const pB = THREE.MathUtils.clamp(scrolled / vw, 0, 1)
          frameTarget = entranceEnd + (totalFrames - entranceEnd) * pB
        }
      }
    }
    const smoothOff = THREE.MathUtils.smoothstep(frameTarget, RESUME_FRAMES, RESUME_FRAMES + WORKS_ENTRANCE)
    const aEff = THREE.MathUtils.lerp(a, 1, smoothOff)
    frameSmooth.current += (frameTarget - frameSmooth.current) * aEff
    const frame = frameSmooth.current
    if (actions.current.length) {
      const t = frame / FPS
      for (const { action: act, duration } of actions.current) {
        act.time = Math.min(t, duration)
      }
      mixer.update(0)
    }
    if (frameRef) frameRef.current = frame

    const s = THREE.MathUtils.clamp(frame / FRAMES_PER_NODE - 1, -1, M - 1)

    // 3) 自动对焦
    if (focusRef) {
      if (inWorks && focusNode) {
        focusNode.getWorldPosition(focusRef.current)
      } else if (s < 0 && startPoint && points[0]) {
        startPoint.getWorldPosition(posA.current)
        points[0].getWorldPosition(posB.current)
        focusRef.current.lerpVectors(posA.current, posB.current, THREE.MathUtils.clamp(s + 1, 0, 1))
      } else {
        const sc = THREE.MathUtils.clamp(s, 0, M - 1)
        const iA = Math.floor(sc)
        const iB = Math.min(iA + 1, M - 1)
        const f = sc - iA
        if (points[iA] && points[iB]) {
          points[iA].getWorldPosition(posA.current)
          points[iB].getWorldPosition(posB.current)
          focusRef.current.lerpVectors(posA.current, posB.current, f)
        }
      }
    }

    // 3b) 景深参数
    if (dofBokehRef && dofRangeRef) {
      if (!dof.has) {
        dofBokehRef.current = -1
      } else {
        const sample = (arr: number[], sv: number, wv: number): number => {
          if (inWorks) return wv
          if (s < 0) return THREE.MathUtils.lerp(sv, arr[0] ?? sv, THREE.MathUtils.clamp(s + 1, 0, 1))
          const sc = THREE.MathUtils.clamp(s, 0, M - 1)
          const iA = Math.floor(sc)
          const iB = Math.min(iA + 1, M - 1)
          return THREE.MathUtils.lerp(arr[iA] ?? 0, arr[iB] ?? 0, sc - iA)
        }
        dofBokehRef.current = sample(dof.bokeh, dof.startBokeh, dof.worksBokeh)
        dofRangeRef.current = sample(dof.range, dof.startRange, dof.worksRange) * scale
      }
    }

    // 2b) 拷贝 glb 相机世界变换 + 鼠标视差
    const camera: any = get().camera
    if (glbCam && camera.isPerspectiveCamera) {
      glbCam.updateWorldMatrix(true, false)
      glbCam.matrixWorld.decompose(camPos.current, camQuat.current, camScl.current)
      const me = 1 - Math.pow(cam.parallaxEase, dt)
      smouse.current.x += (mouse.current.x - smouse.current.x) * me
      smouse.current.y += (mouse.current.y - smouse.current.y) * me
      const ax = THREE.MathUtils.degToRad(cam.parallax)
      paraEuler.current.set(-smouse.current.y * ax, -smouse.current.x * ax, 0)
      paraQuat.current.setFromEuler(paraEuler.current)
      tmpVec.current
        .copy(camPos.current)
        .sub(focusRef.current)
        .applyQuaternion(paraQuat.current)
      if (isMobile.current) tmpVec.current.multiplyScalar(cam.mobilePullback)
      tmpVec.current.add(focusRef.current)
      camera.position.copy(tmpVec.current)
      camera.quaternion.multiplyQuaternions(paraQuat.current, camQuat.current)
      if (isMobile.current && cam.mobileTimelineShift !== 0) {
        const tlWeight = THREE.MathUtils.smoothstep(s, -0.8, 0.3) * (1 - smoothOff)
        if (tlWeight > 0) {
          const dist = camera.position.distanceTo(focusRef.current)
          camera.translateX(-dist * cam.mobileTimelineShift * tlWeight)
        }
      }
      if (camera.fov !== glbCam.fov) {
        camera.fov = glbCam.fov
        camera.updateProjectionMatrix()
      }

      // 3c) Sync LOD0 transform to animated faceNode & perform distance-driven Geometry LOD switching:
      //     Close-up (< 5.6m): full 140k bilateral-smoothed bust + 29x29 curved HD stickers
      //     Wide (> 6.4m): 38k smooth bust + 15x15 stickers (with upgraded 2K/576px HD textures)
      const hdGroup = lod0GroupRef.current
      if (hdGroup) {
        if (faceNode) {
          hdGroup.position.copy(faceNode.position)
          hdGroup.quaternion.copy(faceNode.quaternion)
          hdGroup.scale.copy(faceNode.scale)
        }
        const camDist = camera.position.distanceTo(focusRef.current)
        const wantLod0 = lod0ActiveRef.current ? camDist < LOD0_EXIT_DIST : camDist < LOD0_ENTER_DIST
        if (wantLod0 !== lod0ActiveRef.current) {
          lod0ActiveRef.current = wantLod0
          hdGroup.visible = wantLod0
          for (let i = 0; i < lod1Meshes.length; i++) {
            lod1Meshes[i].visible = !wantLod0
          }
        }
      }

      // 3d) Interactive cursor specular glint light positioned subtly in front of focus point
      glintPosRef.current.set(
        focusRef.current.x + 0.55 + smouse.current.x * 1.45,
        focusRef.current.y + 0.75 + smouse.current.y * 1.05,
        focusRef.current.z + 2.35
      )
    }

    // 4) 眼睛跟随
    if (!eye.enabled || eyes.length === 0 || isMobile.current) return
    const sx = eye.invertX ? -1 : 1
    const sy = eye.invertY ? -1 : 1

    let ax = 0
    let ay = 0
    for (const e of eyes) {
      e.obj.getWorldPosition(tmpVec.current).project(camera)
      ax += tmpVec.current.x
      ay += tmpVec.current.y
    }
    ax /= eyes.length
    ay /= eyes.length

    const mx = mouse.current.x - ax
    const my = mouse.current.y - ay
    const yawBase = sx * mx * THREE.MathUtils.degToRad(eye.maxYaw) * eye.gain
    const pitch = sy * -my * THREE.MathUtils.degToRad(eye.maxPitch) * eye.gain

    const dist = Math.hypot(mx, my)
    const convWeight = THREE.MathUtils.clamp(1 - dist / eye.crossRadius, 0, 1)
    const convRad = THREE.MathUtils.degToRad(eye.crossEye) * convWeight

    for (const e of eyes) {
      const yaw = yawBase - e.sx * convRad
      tmpEuler.current.set(pitch, yaw, 0)
      tmpQuat.current.setFromEuler(tmpEuler.current)
      desiredQuat.current.copy(tmpQuat.current).multiply(e.base)
      e.obj.quaternion.slerp(desiredQuat.current, eye.smooth)
    }
  })

  return (
    <group
      position={[posX, posY, posZ]}
      rotation={[0, (rotationY * Math.PI) / 180, 0]}
      scale={scale}
    >
      <primitive object={model} />
    </group>
  )
}

// Post-processing pipeline: DepthOfField → Bloom → ACES Filmic ToneMapping → Ultra SMAA
function Post2({
  focusRef,
  frameRef,
  dofBokehRef,
  dofRangeRef,
}: {
  focusRef: MutableRefObject<THREE.Vector3>
  frameRef: MutableRefObject<number>
  dofBokehRef: MutableRefObject<number>
  dofRangeRef: MutableRefObject<number>
}) {
  const post = {
    bloomIntensity: 0.34,
    bloomThreshold: 0.9,
    dof: true,
    startBokeh: 2.0,
    startRange: 5.5,
    focusBokeh: 5.2,
    focusRange: 0.72,
    startBlendFrame: 48,
    endBlendFrame: RESUME_FRAMES,
  }

  const dofRef = useRef<any>(null)
  useFrame(() => {
    const e = dofRef.current
    if (!e) return
    if (e.target && focusRef) e.target.copy(focusRef.current)
    const f = frameRef ? frameRef.current : 0
    const wStart = 1 - THREE.MathUtils.smoothstep(f, 0, post.startBlendFrame)
    const wEnd = THREE.MathUtils.smoothstep(f, post.endBlendFrame, RESUME_FRAMES + WORKS_ENTRANCE)
    const w = Math.max(wStart, wEnd)
    if (dofBokehRef && dofBokehRef.current >= 0) {
      e.bokehScale = dofBokehRef.current
      if (e.cocMaterial) e.cocMaterial.focusRange = Math.max(1e-4, dofRangeRef ? dofRangeRef.current : post.focusRange)
    } else {
      e.bokehScale = THREE.MathUtils.lerp(post.focusBokeh, post.startBokeh, w)
      if (e.cocMaterial) e.cocMaterial.focusRange = THREE.MathUtils.lerp(post.focusRange, post.startRange, w)
    }
  })

  return (
    <EffectComposer
      multisampling={4}
      stencilBuffer={false}
      depthBuffer
      frameBufferType={THREE.HalfFloatType}
    >
      {(post.dof ? (
        <DepthOfField
          ref={dofRef}
          target={[0, 1.3, 0]}
          worldFocusRange={post.focusRange}
          bokehScale={post.focusBokeh}
          height={720}
        />
      ) : null) as any}
      <Bloom
        mipmapBlur
        intensity={post.bloomIntensity}
        luminanceThreshold={post.bloomThreshold}
        luminanceSmoothing={0.3}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA preset={SMAAPreset.ULTRA} />
    </EffectComposer>
  )
}

// 场景根组件：展示双层 LOD me.glb / me-lod0.glb（相机由 glb 动画 + 滚动驱动）
export default function Scene() {
  const focusRef = useRef(new THREE.Vector3(0, 1.3, 0))
  const frameRef = useRef(0)
  const dofBokehRef = useRef(-1)
  const dofRangeRef = useRef(0.15)
  const glintPosRef = useRef(new THREE.Vector3(0.6, 1.8, 3.2))

  return (
    <>
      <StudioBackdrop />

      <Suspense fallback={null}>
        <Lights glintPosRef={glintPosRef} />
        <Man2
          focusRef={focusRef}
          frameRef={frameRef}
          dofBokehRef={dofBokehRef}
          dofRangeRef={dofRangeRef}
          glintPosRef={glintPosRef}
        />
      </Suspense>

      <Post2 focusRef={focusRef} frameRef={frameRef} dofBokehRef={dofBokehRef} dofRangeRef={dofRangeRef} />
    </>
  )
}
