import React from "react";
import OsaiLogo from "./OsaiLogo";
import styles from "./osaiHeaderShell.module.css";

export function OsaiHeaderWordmark() {
  return <span className={styles.wordmark}>
    <OsaiLogo size={32} />
    <span><span className={styles.osai}>OSAI</span><span className={styles.defense} data-osai-wordmark-defense>Defense</span></span>
  </span>;
}

/** Show the native brand while request-specific header controls are streaming. */
export function OsaiHeaderShell() {
  return <div aria-hidden="true" className={styles.shell}><OsaiHeaderWordmark /></div>;
}
