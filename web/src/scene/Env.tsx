import { useEffect, useRef } from 'react'
import { useThree, useLoader } from '@react-three/fiber'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import * as THREE from 'three'

// env.hdr 作为光照 / 反射环境（IBL），并可选作为可见背景（替代 Sky.jsx 天空球）。
// three r163+ 原生支持 scene.environmentRotation / scene.backgroundRotation。
export default function Env({
  intensity,
  rotationX,
  rotationY,
  rotationZ,
  asBackground,
  bgIntensity,
  bgBlur,
}: {
  intensity: number
  rotationX: number
  rotationY: number
  rotationZ: number
  asBackground: boolean
  bgIntensity: number
  bgBlur: number
}) {
  const scene = useThree((s) => s.scene)
  const texture = useLoader(RGBELoader, `${import.meta.env.BASE_URL}textures/env.hdr`)

  // 记录接管前的背景（App.jsx 里设的深色），关闭 asBackground 时恢复。
  const initialBg = useRef<any>(null)
  useEffect(() => {
    initialBg.current = scene.background
  }, [scene])

  // Clamp ultra-bright sun texels (e.g. 65504 HALF_MAX in Poly Haven HDRIs) so HalfFloat
  // postprocessing passes (Bloom mipmapBlur / DepthOfField) never overflow to Inf/NaN.
  useEffect(() => {
    const data: unknown = (texture.image as any)?.data
    if (data instanceof Uint16Array) {
      const MAX_HALF_16 = 0x4c00 // fp16 16.0
      for (let i = 0; i < data.length; i++) {
        if ((i & 3) === 3) continue
        const v = data[i]
        if (v >= 0x8000 || (v & 0x7c00) === 0x7c00) {
          data[i] = v === 0x7c00 ? MAX_HALF_16 : 0
        } else if (v > MAX_HALF_16) {
          data[i] = MAX_HALF_16
        }
      }
      texture.needsUpdate = true
    } else if (data instanceof Float32Array) {
      for (let i = 0; i < data.length; i++) {
        if ((i & 3) === 3) continue
        const v = data[i]
        data[i] = Number.isFinite(v) ? Math.min(Math.max(v, 0), 16) : 0
      }
      texture.needsUpdate = true
    }
  }, [texture])

  // 作为光照/反射环境
  useEffect(() => {
    texture.mapping = THREE.EquirectangularReflectionMapping
    scene.environment = texture
    return () => {
      scene.environment = null
    }
  }, [scene, texture])

  useEffect(() => {
    scene.environmentIntensity = intensity
  }, [scene, intensity])

  // 旋转：同一组欧拉角(度→弧度)同时驱动环境反射与背景朝向
  useEffect(() => {
    const x = THREE.MathUtils.degToRad(rotationX)
    const y = THREE.MathUtils.degToRad(rotationY)
    const z = THREE.MathUtils.degToRad(rotationZ)
    scene.environmentRotation.set(x, y, z)
    scene.backgroundRotation.set(x, y, z)
  }, [scene, rotationX, rotationY, rotationZ])

  // 作为可见背景
  useEffect(() => {
    scene.background = asBackground ? texture : initialBg.current
    return () => {
      scene.background = initialBg.current
    }
  }, [scene, texture, asBackground])

  // 背景曝光控制：backgroundIntensity 只缩放背景显示亮度，不影响场景受光；
  // backgroundBlurriness 柔化背景、削弱刺眼高光。
  useEffect(() => {
    scene.backgroundIntensity = bgIntensity
    scene.backgroundBlurriness = bgBlur
  }, [scene, bgIntensity, bgBlur])

  return null
}
