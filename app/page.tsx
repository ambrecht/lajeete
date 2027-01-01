import { demoAssetUrl } from "../src/components/demo-asset-url";
import Link from "next/link";
import styles from "./page.module.css";

export default function Home(){
  return <main className={styles.main}>
    <header className={styles.header}><div className={styles.mark}>PM<span> / </span>01</div><div>PHOTOGRAPHIC MONTAGE & CINEMA STUDIO</div></header>
    <div className={styles.hero}>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>GENESIS 6.0 / PHOTOGRAPHIC DARKROOM</p>
        <h1>Photographia<br/>Mortalis</h1>
        <p className={styles.subtitle}>Time lives between photographs.</p>
        <p className={styles.description}>A cinematic instrument for photography, silence and memory. Compare three 60-second edits of the same original material: the digital camera, photographic montage and a rare spatial movement. Develop the same negative in silver, noir or matte, without changing the source.</p>
        <div className={styles.actions}><Link className={styles.primary} href="/cinema/montage">Compare film editions <span aria-hidden="true">→</span></Link><Link href="/cinema">Enter cinema</Link><Link href="/studio">Open Studio ↗</Link><Link href="/camera-lab/motion-curves">Director curves ↗</Link></div>
        <p className={styles.note}>Original photographic studies · NOIR narration · one shared 60-second soundtrack excerpt</p>
      </div>
      <Link className={styles.poster} href="/cinema/montage" aria-label="Watch the three-edit Montage Study">
        <img src={demoAssetUrl("/demo/images/03-ballroom.jpg")} alt="Original generated still, abandoned ballroom"/>
        <div className={styles.posterCaption}><span>STUDY 006</span><strong>The House of Memory</strong><span>60s / A B C</span></div>
      </Link>
    </div>
    <section className={styles.sections} aria-label="Project modules">
      <Link href="/cinema/montage"><span>01</span><strong>MONTAGE</strong><small>Three edits / optical darkroom</small></Link>
      <Link href="/cinema"><span>02</span><strong>CINEMA</strong><small>Original 82-second film</small></Link>
      <Link href="/studio"><span>03</span><strong>STUDIO</strong><small>Available / local authoring · photo + sound</small></Link>
      <Link href="/camera-lab"><span>04</span><strong>CAMERA LAB</strong><small>2D / depth / Spark / video</small></Link>
      <Link href="/reader"><span>05</span><strong>PHOTO-ROMAN</strong><small>Manual photographic reading</small></Link>
    </section>
    <footer className={styles.footer}><span>PHOTOGRAPHIA MORTALIS STUDIO</span><span>Original study / no material from the reference film</span></footer>
  </main>;
}
