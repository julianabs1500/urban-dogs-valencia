import Image from "next/image";
import Link from "next/link";
import { Gallery, type Photo } from "@/components/Gallery";
import { Icon, WhatsAppIcon, type IconName } from "@/components/Icon";
import { duracion, euros } from "@/lib/booking";
import { getContacto, getServices, type Icono } from "@/lib/content";
import { DEMO, DEMO_SERVICES } from "@/lib/demo";
import { SITE_URL, SLOGAN, whatsappLink } from "@/lib/site";

const ICON: Record<Icono, IconName> = { individual: "person", personalizado: "map", activo: "bolt", cuidado: "sparkles" };

// Se enseñan mientras no haya servicios con precio en el panel
const FALLBACK = [
  { nombre: "Paseos individuales", descripcion: "Atención exclusiva y adaptada al ritmo, carácter y necesidades de cada perro.", etiqueta: "Atención 100% dedicada", icono: "individual" },
  { nombre: "Paseos personalizados", descripcion: "Recorridos y actividades adaptados a la energía y personalidad de cada mascota.", etiqueta: "A medida de tu perro", icono: "personalizado" },
  { nombre: "Paseos para perros activos", descripcion: "Actividad física, exploración y estimulación durante el paseo.", etiqueta: "Vitalidad y estímulo", icono: "activo" },
  { nombre: "Cuidado y atención personalizada", descripcion: "Servicio adaptado a las necesidades particulares de cada cliente, sujeto a disponibilidad.", etiqueta: "Sujeto a disponibilidad", icono: "cuidado" },
] as const;

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=80`;
const PHOTOS: Photo[] = [
  { src: unsplash("1530281700549-e82e7bf110d6"), alt: "Paseo individual en zonas verdes de Valencia", tag: "Zonas verdes", caption: "Exploración y calma al aire libre" },
  { src: unsplash("1552053831-71594a27632d"), alt: "Atención personalizada durante el paseo", tag: "Cuidado exclusivo", caption: "Atención dedicada a cada perro" },
  { src: unsplash("1534361960057-19889db9621e"), alt: "Perro activo haciendo ejercicio en un parque", tag: "Vitalidad", caption: "Actividad física y estimulación" },
  { src: unsplash("1517849845537-4d257902454a"), alt: "Paseo urbano seguro por la ciudad", tag: "Entorno urbano", caption: "Seguridad y control en ciudad" },
  { src: unsplash("1583511655857-d19b40a7a54e"), alt: "Perro tranquilo y feliz", tag: "Confianza", caption: "Adaptados a cada personalidad" },
  { src: unsplash("1601758228041-f3b2795255f1"), alt: "Paseo responsable y seguro", tag: "Paseo consciente", caption: SLOGAN },
];

const STEPS = [
  ["Elige el paseo y la hora", "Escoge el servicio, el día y una hora libre de la agenda. Ves el precio antes de reservar."],
  ["Cuéntanos sobre tu perro", "Su carácter, tamaño, edad y cualquier cuidado especial que necesite."],
  ["Paga como prefieras", "Con tarjeta al reservar o en efectivo el día del paseo. Te confirmamos la reserva al momento."],
  ["Disfruta de la tranquilidad", "Pasamos a recogerlo a la hora acordada y vuelve a casa feliz y bien atendido."],
] as const;

export default async function Home() {
  const [real, contacto] = await Promise.all([getServices(), getContacto()]);
  const services = real.length || !DEMO ? real : DEMO_SERVICES;
  const wsp = whatsappLink(contacto.whatsapp);
  const schema = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    additionalType: "https://schema.org/PetService",
    name: "Urban Dogs Valencia",
    slogan: SLOGAN,
    url: SITE_URL,
    areaServed: { "@type": "City", name: "Valencia" },
    address: { "@type": "PostalAddress", addressLocality: "Valencia", addressCountry: "ES" },
    ...(contacto.telefono && { telephone: contacto.telefono }),
    ...(contacto.email && { email: contacto.email }),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      <section id="inicio" className="hero">
        <Image src="https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=2000&q=80" alt="" fill priority sizes="100vw" className="hero-img" />
        <div className="hero-shade" />
        <div className="wrap hero-body">
          <p className="badge"><span className="dot" />Urban Dogs Valencia · Dog Walking &amp; Care</p>
          <h1>Mucho más que un paseo. <span className="gold-text">Su bienestar es nuestra prioridad.</span></h1>
          <p className="lead">Paseos personalizados para perros en Valencia, con atención, responsabilidad y cariño.</p>
          <p className="slogan with-line">«{SLOGAN}»</p>
          <div className="hero-actions">
            <Link href="/reservar" className="btn btn-gold btn-lg">Reservar un paseo <Icon name="arrow" size={20} stroke={2} /></Link>
            <Link href="#sobre-nosotros" className="btn btn-outline btn-lg">Conócenos</Link>
          </div>
        </div>
        <div className="wrap pillars">
          {([
            ["shield", "Paseos seguros y responsables", "Supervisión constante y rutas cuidadas en Valencia."],
            ["people", "Atención personalizada", "Adaptada al carácter, ritmo y edad de cada perro."],
            ["heart", "Bienestar y felicidad animal", "Respeto, paciencia y cariño en cada salida."],
          ] as const).map(([icon, title, text]) => (
            <div key={title} className="pillar card">
              <span className="icon-box"><Icon name={icon} /></span>
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="divider" />

      <section id="servicios" className="section bg-900 glow-left">
        <div className="wrap">
          <header className="section-head">
            <p className="eyebrow">Excelencia en cada recorrido</p>
            <h2>Nuestros servicios</h2>
            <p>Paseos profesionales en Valencia diseñados a medida, priorizando siempre la seguridad, la calma y el equilibrio físico y emocional de tu compañero.</p>
          </header>
          <div className="services">
            {services.length > 0
              ? services.map((s, i) => (
                  <article key={s.id} className="service card">
                    <div className="service-top">
                      <span className="icon-box lg"><Icon name={ICON[s.icono]} size={28} /></span>
                      <span className="service-num">{String(i + 1).padStart(2, "0")}</span>
                    </div>
                    <h3>{s.nombre}</h3>
                    <p>{s.descripcion}</p>
                    <div className="service-foot">
                      <span className="service-price">
                        <span>{s.duracionMinima === s.duracionMaxima ? duracion(s.duracionMinima) : `De ${duracion(s.duracionMinima)} a ${duracion(s.duracionMaxima)}`}{s.etiqueta && ` · ${s.etiqueta}`}</span>
                        {s.precioGrupoHoraCents > 0 && <span>En grupo <strong>{euros(s.precioGrupoHoraCents)}</strong>/hora</span>}
                        <span>Solo <strong>{euros(s.precioSoloHoraCents)}</strong>/hora</span>
                      </span>
                      <Link href={`/reservar?servicio=${s.id}`} className="link-arrow">Reservar <Icon name="chevron" size={16} stroke={2} /></Link>
                    </div>
                  </article>
                ))
              : FALLBACK.map((s, i) => (
                  <article key={s.nombre} className="service card">
                    <div className="service-top">
                      <span className="icon-box lg"><Icon name={ICON[s.icono]} size={28} /></span>
                      <span className="service-num">{String(i + 1).padStart(2, "0")}</span>
                    </div>
                    <h3>{s.nombre}</h3>
                    <p>{s.descripcion}</p>
                    <div className="service-foot">
                      <span className="service-price"><small>{s.etiqueta}</small></span>
                      <Link href="#contacto" className="link-arrow">Consulta disponibilidad <Icon name="chevron" size={16} stroke={2} /></Link>
                    </div>
                  </article>
                ))}
          </div>
          <p className="center">
            <Link href="/reservar" className="btn btn-outline">Ver horas libres y reservar <Icon name="arrow" size={18} stroke={2} /></Link>
          </p>
        </div>
      </section>

      <div className="divider" />

      <section id="sobre-nosotros" className="section bg-950">
        <div className="wrap about">
          <div className="about-photo">
            <Image src="https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=900&q=80" alt="Perro tranquilo y feliz bajo cuidado profesional" fill sizes="(min-width: 1024px) 40vw, 100vw" />
          </div>
          <div>
            <p className="eyebrow">Nuestra filosofía</p>
            <h2 className="title">Compromiso real con quienes más <span className="gold-text">confían en ti</span></h2>
            <blockquote className="quote">
              «Entendemos que tu perro no es simplemente una mascota: es parte de tu familia. Por eso queremos ofrecer un servicio de paseo basado en la confianza, el respeto y la responsabilidad. Nuestro objetivo es que cada paseo sea una experiencia positiva, segura y adaptada a sus necesidades».
            </blockquote>
            <div className="values">
              <div>
                <span className="icon-box sm"><Icon name="check" size={20} stroke={1.8} /></span>
                <div>
                  <h3>Trato cercano y transparente</h3>
                  <p>Comunicación directa contigo antes, durante y después de cada paseo.</p>
                </div>
              </div>
              <div>
                <span className="icon-box sm"><Icon name="check" size={20} stroke={1.8} /></span>
                <div>
                  <h3>Respeto por sus tiempos</h3>
                  <p>Sin prisas ni masificaciones; cada perro disfruta del paseo a su propio ritmo.</p>
                </div>
              </div>
            </div>
            <div className="about-actions">
              <Link href="/reservar" className="btn btn-gold">Reservar su primer paseo</Link>
              {wsp && <a href={wsp} target="_blank" rel="noreferrer" className="btn btn-outline"><WhatsAppIcon /> Hablemos por WhatsApp</a>}
            </div>
          </div>
        </div>
      </section>

      <div className="divider" />

      <section id="como-funciona" className="section bg-900">
        <div className="wrap">
          <header className="section-head">
            <p className="eyebrow">Proceso sencillo y transparente</p>
            <h2>¿Cómo funciona?</h2>
            <p>Cuatro pasos para que tu perro esté en las mejores manos desde el primer día.</p>
          </header>
          <ol className="steps">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="card">
                <span className="step-num">{i + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="divider" />

      <section id="galeria" className="section bg-950">
        <div className="wrap">
          <header className="gallery-head">
            <div>
              <p className="eyebrow">Momentos de bienestar en Valencia</p>
              <h2 className="title">Galería <span className="gold-text">Urban Dogs</span></h2>
            </div>
            <p className="muted">Espacios verdes, paseos tranquilos y exploración responsable en parques y calles de Valencia.</p>
          </header>
          <Gallery photos={PHOTOS} />
        </div>
      </section>

      <div className="divider" />

      <section id="contacto" className="section bg-900 glow-right">
        <div className="wrap contact">
          <div>
            <p className="eyebrow">Atención directa en Valencia</p>
            <h2 className="title">Reserva tu paseo o <span className="gold-text">solicita información</span></h2>
            <p className="muted">Elige día y hora en la agenda y recibe la confirmación al momento. Si prefieres hablar antes con nosotros, escríbenos.</p>
            <div className="contact-actions">
              <Link href="/reservar" className="btn btn-gold btn-lg"><Icon name="calendar" size={20} stroke={2} /> Reservar online</Link>
              {wsp && <a href={wsp} target="_blank" rel="noreferrer" className="btn btn-outline btn-lg"><WhatsAppIcon /> Escríbenos por WhatsApp</a>}
            </div>
          </div>
          <dl className="contact-info card">
            <div>
              <Icon name="pin" />
              <dt>Zona de servicio</dt>
              <dd>Valencia ciudad{contacto.zonas && ` · ${contacto.zonas}`}</dd>
            </div>
            {contacto.telefono && (
              <div>
                <Icon name="phone" />
                <dt>Teléfono</dt>
                <dd><a href={`tel:${contacto.telefono.replace(/\s/g, "")}`}>{contacto.telefono}</a></dd>
              </div>
            )}
            {contacto.email && (
              <div>
                <Icon name="mail" />
                <dt>Correo</dt>
                <dd><a href={`mailto:${contacto.email}`}>{contacto.email}</a></dd>
              </div>
            )}
            {contacto.horario && (
              <div>
                <Icon name="clock" />
                <dt>Horario</dt>
                <dd>{contacto.horario}</dd>
              </div>
            )}
          </dl>
        </div>
      </section>
    </>
  );
}
