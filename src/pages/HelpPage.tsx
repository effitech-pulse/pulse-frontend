import {useEffect,useRef,useState} from 'react';
import {Input} from 'antd';
import {ArrowLeftOutlined,LinkOutlined,RightOutlined} from '@ant-design/icons';
import {Link,useLocation,useOutletContext,useParams} from 'react-router-dom';
import {useAuth} from '@/auth/AuthProvider';
import {routeAccess} from '@/auth/authorization';
import {resolveHelp,searchHelp,type HelpGuide} from '@/lib/help';
import userGuide from '@/content/help/user-guide.json';
import businessGuide from '@/content/help/business-guide.json';
import '@/styles/help.css';
const guides:HelpGuide[]=[userGuide,businessGuide];
const articlePath=(guideId:string,articleId:string)=>`/help/${guideId}/${articleId}`;
export interface HelpHostContext {helpRouteEnabled?:(path:string)=>boolean}

export function HelpPage(){
 const {guideId,articleId,'*':unknownPath}=useParams(),location=useLocation(),{principal}=useAuth();
 const host=useOutletContext<HelpHostContext|undefined>();
 const [query,setQuery]=useState(''),[copyStatus,setCopyStatus]=useState('');
 const heading=useRef<HTMLHeadingElement>(null);
 const resolved=unknownPath?{kind:'not-found' as const}:resolveHelp(guides,guideId,articleId),searching=query.trim().length>0;
 const results=searching?searchHelp(guides,query):[];
 useEffect(()=>{setQuery('');setCopyStatus('');heading.current?.focus();},[location.pathname]);
 const linkAllowed=(to:string)=>/^\/help(?:\/|$)/.test(to)||(host?.helpRouteEnabled?.(to)===true&&routeAccess(principal,to));
 const clearSearch=()=>setQuery('');
 const article=resolved.kind==='article'?resolved.article:undefined;
 const guide=resolved.kind==='article'||resolved.kind==='guide'?resolved.guide:undefined;
 const copyLink=async()=>{if(!guide||!article)return;try{await navigator.clipboard.writeText(new URL(articlePath(guide.id,article.id),window.location.origin).href);setCopyStatus('Ссылка скопирована');}catch{setCopyStatus('Не удалось скопировать. Скопируйте адрес статьи из строки браузера.');}};
 const contents=guide?<nav aria-label="Статьи руководства"><ul>{guide.articles.map(item=><li key={item.id}><Link to={articlePath(guide.id,item.id)} onClick={clearSearch} aria-current={article?.id===item.id?'page':undefined}>{item.title}</Link></li>)}</ul></nav>:null;
 return <div className="help-page">
  {guide?<Link className="help-action help-back" to={resolved.kind==='article'?`/help/${guide.id}`:'/help'} onClick={clearSearch}><ArrowLeftOutlined aria-hidden="true"/>{resolved.kind==='article'?guide.title:'Вся справка'}</Link>:null}
  {resolved.kind==='index'?<><h1 ref={heading} tabIndex={-1}>Справка</h1><p className="help-muted">Руководство по интерфейсу и рабочим процессам Pulse.</p></>:null}
  {resolved.kind==='guide'?<><h1 ref={heading} tabIndex={-1}>{guide?.title}</h1><p className="help-muted">{guide?.description}</p></>:null}
  <div className="help-search"><label htmlFor="help-search">Поиск по справке</label><div className="help-search-controls"><Input id="help-search" value={query} placeholder="Название, действие или термин" onChange={event=>setQuery(event.target.value)}/>{query?<button type="button" className="help-action help-clear" aria-label="Очистить поиск" onClick={clearSearch}>Очистить</button>:null}</div></div>
  {searching?<section className="help-search-results" aria-labelledby="help-results-title"><h2 id="help-results-title">Результаты поиска</h2><p className="help-muted" role="status">Найдено статей: {results.length}</p>{results.length?<ul>{results.map(({guide:resultGuide,article:resultArticle})=><li key={`${resultGuide.id}/${resultArticle.id}`}><Link to={articlePath(resultGuide.id,resultArticle.id)} className="help-result" onClick={clearSearch}><strong>{resultArticle.title}</strong><span>{resultArticle.summary}</span><small>{resultGuide.title}</small></Link></li>)}</ul>:<div className="help-empty"><h3>Ничего не найдено</h3><p>Попробуйте другое слово или откройте оглавление руководства.</p><button type="button" className="help-action" onClick={clearSearch}>Очистить поиск</button></div>}</section>
  :resolved.kind==='not-found'?<section className="help-empty"><h1 ref={heading} tabIndex={-1}>Статья не найдена</h1><p>Проверьте адрес или выберите статью в справке.</p><Link className="help-action" to="/help">Открыть справку<RightOutlined aria-hidden="true"/></Link></section>
  :resolved.kind==='index'||resolved.kind==='guide'?<div className={`help-guides${guide?' help-guides-single':''}`}>{(guide?[guide]:guides).map(item=><section className="help-guide" key={item.id}>{!guide?<><h2>{item.title}</h2><p className="help-muted">{item.description}</p><Link className="help-action" to={`/help/${item.id}`}>Открыть руководство<RightOutlined aria-hidden="true"/></Link></>:null}<ul>{item.articles.map(entry=><li key={entry.id}><Link className="help-article-row" to={articlePath(item.id,entry.id)}>{guide?<><strong>{entry.title}</strong><span>{entry.summary}</span></>:entry.title}</Link></li>)}</ul></section>)}</div>
  :guide&&article?<div className="help-reader-layout"><aside className="help-contents"><h2>В этом руководстве</h2>{contents}</aside><details className="help-mobile-contents" key={location.pathname}><summary>Оглавление</summary>{contents}</details><article className="help-reader"><h1 ref={heading} tabIndex={-1}>{article.title}</h1><p className="help-summary">{article.summary}</p><button type="button" className="help-action" aria-label="Скопировать ссылку на статью" onClick={()=>void copyLink()}>Скопировать ссылку<LinkOutlined aria-hidden="true"/></button><p role="status" className="help-copy-status">{copyStatus}</p><p className="help-guide-label">{guide.title}</p>{article.sections.map((section,index)=><section className="help-section" key={index}><h2>{section.heading}</h2>{section.paragraphs?.map((paragraph,i)=><p key={i}>{paragraph}</p>)}{section.steps?<ol>{section.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>:null}{section.bullets?<ul>{section.bullets.map((bullet,i)=><li key={i}>{bullet}</li>)}</ul>:null}{section.links?.filter(link=>linkAllowed(link.to)).map(link=><Link key={link.to} className="help-action" to={link.to} onClick={clearSearch}>{link.label}<RightOutlined aria-hidden="true"/></Link>)}</section>)}<Link className="help-action help-back" to={`/help/${guide.id}`} onClick={clearSearch}><ArrowLeftOutlined aria-hidden="true"/>К оглавлению руководства</Link></article></div>:null}
 </div>;
}
