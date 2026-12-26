export function Spark({ className = '' }: { className?: string }) {
  return <svg className={'spark ' + className} viewBox="0 0 13 13" fill="currentColor" aria-hidden="true" shapeRendering="crispEdges">
    <path d="M6 0h1v3h1v2h2v1h3v1h-3v1H8v2H7v3H6v-3H5V8H3V7H0V6h3V5h2V3h1z"/>
    <path className="center" d="M6 4h1v2h2v1H7v2H6V7H4V6h2z"/>
  </svg>
}

export function Scenery() {
  return <div className="scenery" aria-hidden="true">
    <div className="dots"/>
    <div className="clouds"><i/><i/><i/><i/></div>
    <div className="hills"><i/><i/></div>
    <div className="sprites">
      <div className="computer">
        <img src="/art/computer.svg" alt="" />
        <Spark className="star-a"/><Spark className="star-b"/>
        <i className="pixel p1"/>
      </div>
      <div className="cat">
        <img src="/art/cat.svg" alt=""/>
        <img src="/art/heart.svg" alt="" className="heart"/>
        <Spark className="star-c"/><Spark className="star-d"/>
        <i className="pixel p2"/>
      </div>
      <Spark className="star-e"/><Spark className="star-f"/>
    </div>
  </div>
}
