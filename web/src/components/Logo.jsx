import logo from '../assets/ageless-one-logo.webp'

export default function Logo({ height = 56 }) {
  return <img className="logo-img" src={logo} alt="AgelessOne" style={{ height }} draggable="false" />
}
