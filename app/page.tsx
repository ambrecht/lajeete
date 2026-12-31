import { demoAssetUrl } from "../src/components/demo-asset-url";
import Link from "next/link";
import styles from "./page.module.css";

export default function Home(){
  return <main className={styles.main}>
    <header className={styles.header}><div className={styles.mark}>PM<span> / </span>01</div><div>SPATIAL PHOTOGRAPHIC CINEMA ENGINE</div></header>
    <div className={styles.hero}>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>GENESIS 3.1 / MIXED TIMELINE STUDY</p>
        <h1>Photographia<br/>Mortalis</h1>
        <p className={styles.subtitle}>The photograph becomes a room of memory.</p>
        <p className={styles.description}>A cinematic instrument for still images, silence, sound and the passage of time. This first study presents an original photographic short.</p>
        <div className={styles.actions}><Link className={styles.primary} href="/cinema">Enter cinema <span aria-hidden="true">→</span></Link><Link href="/reader">Photo-roman ↗</Link><Link href="/cinema/spatial-study">Mixed spatial study ↗</Link></div>
        <p className={styles.note}>Original synthetic imagery · NOIR synthetic narration / original GUIDE alternate · 82 seconds</p>
      </div>
      <Link className={styles.poster} href="/cinema" aria-label="Watch The House of Memory">
        <img src={demoAssetUrl("/demo/images/03-ballroom.jpg")} alt="Original generated still, abandoned ballroom"/>
        <div className={styles.posterCaption}><span>FILM 001</span><strong>The House of Memory</strong><span>4:3 / B&amp;W</span></div>
      </Link>
    </div>
    <section className={styles.sections} aria-label="Project modules">
      <Link href="/cinema"><span>01</span><strong>CINEMA</strong><small>Available / timeline playback</small></Link>
      <Link href="/reader"><span>02</span><strong>PHOTO-ROMAN</strong><small>Available / manual reading</small></Link>
      <Link href="/studio"><span>03</span><strong>STUDIO</strong><small>Available / local authoring</small></Link>
      <Link href="/camera-lab"><span>04</span><strong>CAMERA LAB</strong><small>Available / 2D + multiplane</small></Link>
      <div><span>05</span><strong>ARCHIVE</strong><small>Planned / GENESIS 4</small></div>
    </section>
    <footer className={styles.footer}><span>PHOTOGRAPHIA MORTALIS STUDIO</span><span>Original study / no material from the reference film</span></footer>
  </main>;
}
