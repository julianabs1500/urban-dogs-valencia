import Link from "next/link";

export default function NotFound() {
  return (
    <section className="page">
      <div className="wrap narrow center">
        <h1 className="title">Esta página no existe</h1>
        <p className="muted">Puede que el enlace esté mal escrito o que la página se haya movido.</p>
        <Link href="/" className="btn btn-gold">Volver al inicio</Link>
      </div>
    </section>
  );
}
