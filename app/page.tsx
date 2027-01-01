import { demoAssetUrl } from "../src/components/demo-asset-url";
import Link from "next/link";
import styles from "./page.module.css";

export default function Home(){
  return <main className={styles.main}>
    <header className={styles.header}><div className={styles.mark}>PM<span> / </span>01</div><div>PHOTOGRAPHIC MONTAGE & CINEMA STUDIO</div></header>
    <div className={styles.hero}>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>GENESIS 7.0 / PHOTOGRAPHIC CONTINUITY</p>
        <h1>Photographia<br/>Mortalis</h1>
        <p className={styles.subtitle}>Time lives between photographs.</p>
        <p className={styles.description}>A cinematic instrument for photography, silence and memory. Enter the empty ballroom: compare moving a single negative with cutting between four distinct synthetic photographs of the same imagined place. Explore the original film, optical darkroom and local studio.</p>
        <div className={styles.actions}><Link className={styles.primary} href="/cinema/continuity">Watch photographic continuity <span aria-hidden="true">→</span></Link><Link href="/cinema/montage">Compare film editions</Link><Link href="/cinema">Enter cinema</Link><Link href="/studio">Open Studio ↗</Link><Link href="/camera-lab/motion-curves">Director curves ↗</Link></div>
        <p className={styles.note}>Study 007 · five settings · four synthetic views · thirty seconds of silence</p>
      </div>
      <Link className={styles.poster} href="/cinema/continuity" aria-label="Watch The Empty Ballroom">
        <img src={demoAssetUrl("/demo/continuity/02-window-axis.jpg")} alt="New synthetic low camera angle in the abandoned ballroom"/>
        <div className={styles.posterCaption}><span>STUDY 007</span><strong>The Empty Ballroom</strong><span>30s / A B</span></div>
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
