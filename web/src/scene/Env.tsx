import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'

// Procedural luxury studio softbox IBL (512x512 cubemap baked once on GPU).
// Replaces the low-res outdoor HDRI with razor-sharp softbox & rim reflections
// so glossy eyes, satin skin, silky hair, and laminated vinyl stickers gleam cleanly
// with zero external HDR download and zero NaN/Inf sun texels.
export default function Env({ intensity = 1.1 }: { intensity?: number }) {
  return (
    <Environment resolution={512} frames={1} environmentIntensity={intensity}>
      {/* Soft ambient studio shell so dark angles stay luminous */}
      <mesh scale={40}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial color="#182233" side={THREE.BackSide} />
      </mesh>

      {/* Overhead diffused studio canopy softbox */}
      <Lightformer
        form="ring"
        intensity={2.4}
        color="#fff6ec"
        position={[0, 8, 1.5]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[10, 10, 1]}
      />

      {/* Main warm key softbox (front-right 40°): crisp eye catchlights + cheek sticker gloss */}
      <Lightformer
        form="rect"
        intensity={4.2}
        color="#fff2e2"
        position={[5.5, 3.2, 5.5]}
        scale={[5.2, 4.2, 1]}
        target={[0, 0.8, 0]}
      />

      {/* Secondary soft cool-white fill softbox (front-left 45°): smooth sheen on left-cheek stickers */}
      <Lightformer
        form="rect"
        intensity={1.9}
        color="#dcebff"
        position={[-5.2, 2.0, 5.0]}
        scale={[5.5, 4.0, 1]}
        target={[0, 0.8, 0]}
      />

      {/* Cool ice-blue rim strip (back-left): carves a clean studio specular edge on hair & silhouette */}
      <Lightformer
        form="rect"
        intensity={5.0}
        color="#7cc0ff"
        position={[-6.2, 3.6, -3.5]}
        scale={[2.4, 8.5, 1]}
        target={[0, 1.0, 0]}
      />

      {/* Warm amber accent rim strip (back-right): editorial warm/cool studio balance */}
      <Lightformer
        form="rect"
        intensity={3.0}
        color="#ffc899"
        position={[5.8, 2.6, -3.8]}
        scale={[2.2, 7.0, 1]}
        target={[0, 1.0, 0]}
      />

      {/* Subtle bright catchlight pin above front-center for vivid glossy eye & sticker sparkle */}
      <Lightformer
        form="circle"
        intensity={4.8}
        color="#ffffff"
        position={[1.4, 2.8, 6.2]}
        scale={1.15}
        target={[0, 0.9, 0]}
      />

      {/* Gentle upward floor bounce so chin & neck shadows stay velvety */}
      <Lightformer
        form="rect"
        intensity={0.9}
        color="#33435c"
        position={[0, -5.5, 2.0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[14, 14, 1]}
      />
    </Environment>
  )
}
