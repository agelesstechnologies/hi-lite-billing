import logo from '../assets/ageless-one-logo.webp'

export default function Logo({ height = 56 }) {
  return <img className="block w-auto max-w-full select-none drop-shadow-[0_2px_10px_rgb(0_0_0/0.45)]" src={logo} alt="AgelessOne" style={{ height }} draggable="false" />
}
