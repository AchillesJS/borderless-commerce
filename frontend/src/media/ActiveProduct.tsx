import { t, useLocale } from '../design/locale';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { LocalizedProduct, PriceQuote, ViewerPreference } from '../../../contracts/types';

type Props={id:string|null;currency?:ViewerPreference['currency'];language?:ViewerPreference['display_language'];onPurchase?:(quote:PriceQuote)=>void;live?:boolean;pending?:boolean};
export default function ActiveProduct({id,currency='CNY',language='zh-CN',onPurchase,live=false,pending=false}:Props){
  useLocale();
  const [data,setData]=useState<LocalizedProduct|null>(null);
  const [error,setError]=useState('');
  const [quantity,setQuantity]=useState(1);
  const en=language==='en';
  const label=(zh:string,english:string)=>en?english:zh;
  useEffect(()=>{setQuantity(1);},[id]);
  useEffect(()=>{
    setData(null);setError('');if(!id)return;
    const abort=new AbortController();
    fetch(`/api/localization/products/${id}?currency=${currency}&language=${language}&quantity=${quantity}`,{signal:abort.signal})
      .then(async response=>{if(!response.ok)throw Error(t("商品信息不可用 / Product unavailable"));const value=await response.json();if(!abort.signal.aborted)setData(value);})
      .catch(error=>{if(!abort.signal.aborted)setError(String(error));});
    return ()=>abort.abort();
  },[id,currency,language,quantity]);
  if(!id)return <aside className="active-product"><h3>{label('当前商品','Active product')}</h3><p>{label('未选择商品','No product selected')}</p></aside>;
  const current=data?.detail.product.id===id && data.price.target_currency===currency && data.name.requested_language===language && data.price.quantity===quantity ? data:null;
  if(!current)return <aside className="active-product"><p>{error || label('正在加载商品','Loading product')}</p></aside>;
  const {detail,name,description,price,image_url}=current;
  const {product,compliance}=detail;
  const unknown=label('未知','Unknown');
  const statuses:Record<string,string>={unknown,eligible:label('符合','Eligible'),ineligible:label('不符合','Ineligible'),pending:label('待审批','Pending'),approved:label('已批准（手动记录）','Approved (manual record)'),rejected:label('已拒绝','Rejected'),compliant:label('合规（手动记录）','Compliant (manual record)'),noncompliant:label('不合规','Noncompliant')};
  return <aside className="active-product" data-testid="active-product"><h3>{label('当前商品','Active product')}</h3>
    {image_url && <img className="product-image" src={image_url} alt={name.text || ''} />}
    <h4>{name.text}</h4>{name.fallback && <p className="muted" data-testid="name-fallback">{label('该语言名称缺失，显示原文','Name localization unavailable; original shown')}</p>}
    <p className="badge">{product.synthetic?label('合成测试数据','Synthetic test data'):label('非合成标记，未自动核验','Non-synthetic label; not automatically verified')}</p>
    <p>{description.text || unknown}</p>{description.fallback && <p className="muted">{label('该语言描述缺失，保留原文或未知','Description localization unavailable; original or unknown retained')}</p>}
    <div className="price-panel"><p>{label('原始单价','Original unit price')}: <strong data-testid="original-price">{price.original_unit?.formatted || unknown}</strong></p>
      <p>{label('估算单价','Estimated converted unit price')}: <strong data-testid="converted-price">{price.estimated_unit?.formatted || (price.status==='canonical'?label('同币种，无需转换','Same currency; no conversion'):label('估价不可用','Estimate unavailable'))}</strong></p>
      {price.stale && <p className="warning" data-testid="stale-rate">{label('汇率超过72小时，非实时','Rate older than 72 hours; not real-time')}</p>}
      {price.synthetic_rate && <p className="badge">{label('合成测试汇率','SYNTHETIC TEST RATES')}</p>}
      {price.rates[0] && <p className="rate-source" data-testid="rate-source">{label('汇率日期与来源','Rate date / source')}: {price.rates[0].effective_at} · {price.rates[0].source_title}<br/>{price.rates[0].source_reference}<br/>{price.rates.map(rate=>`${rate.base_currency} → ${rate.quote_currency}: ${rate.rate}${rate.inverse?' (inverse)':''}`).join(' · ')}</p>}
      <p className="muted">{label('仅为信息估价，不含运费、税费或结算费用','Informational estimate only; excludes shipping, taxes and settlement')}</p>
      {price.status==='unavailable_rate' && <p>{label('缺少符合条件的已核验汇率','No eligible verified exchange rate')}</p>}
    </div>
    {onPurchase && <div className="purchase-panel"><h4>{label('模拟购买，无实际付款','SIMULATED PURCHASE — NO PAYMENT')}</h4>
      <label>{label('购买数量','Purchase quantity')}<input aria-label="Purchase quantity" type="number" min="1" max="99" value={quantity} onChange={event=>{const next=Number(event.target.value);if(Number.isInteger(next)&&next>=1&&next<=99)setQuantity(next);}} /></label>
      <p>{label('原始总额','Canonical total')}: <strong data-testid="canonical-total">{price.original_total?.formatted || unknown}</strong></p>
      <p>{label('估算本地总额','Estimated localized total')}: <strong data-testid="converted-total">{price.estimated_total?.formatted || (price.status==='canonical'?price.original_total?.formatted:label('估价不可用','Estimate unavailable'))}</strong></p>
      <button disabled={!live || pending || !price.original_total || price.status==='unsupported_currency'} onClick={()=>onPurchase(price)}>{label('发起模拟购买','Simulate purchase')}</button>
      <p className="muted">{label('不收集买家个人信息，不产生付款或真实订单','No buyer personal data, payment or real order')}</p>
    </div>}
    <details className="product-facts"><summary>{label('商品事实与合规记录','Product facts & compliance')}</summary><dl><dt>{label('国家与地区','Country / region')}</dt><dd>{product.country_of_origin || unknown} · {product.region_of_origin || unknown}</dd><dt>{label('包装与数量','Packaging / quantity')}</dt><dd>{product.packaging || unknown} · {product.quantity || unknown}</dd></dl>
    <h5>{label('商品特征（原文）','Characteristics (original facts)')}</h5>{Object.entries(product.characteristics).length?<dl>{Object.entries(product.characteristics).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>:<p>{unknown}</p>}
    <dl><dt>{label('商品资格','Eligibility')}</dt><dd>{statuses[compliance.eligibility_status]}</dd><dt>{label('主办方审批','Organizer approval')}</dt><dd>{statuses[compliance.organizer_approval_status]}</dd><dt>{label('零关税资格','Zero tariff')}</dt><dd>{statuses[compliance.zero_tariff_status]}</dd><dt>{label('海关合规','Customs')}</dt><dd>{statuses[compliance.customs_status]}</dd></dl>
    </details>{onPurchase ? <details><summary>{label('查看来源与详情','Evidence & details')}</summary>{detail.evidence.length?detail.evidence.map(item=><div className="source-record" key={item.id}><strong>{item.source_title}</strong><p>{item.factual_statement}</p><p>{item.verification_status} · {item.source_reference}</p>{item.synthetic&&<p>SYNTHETIC</p>}</div>):<p>{label('暂无证据','No evidence yet')}</p>}</details> : <Link to={`/catalog/${id}`}>{label('查看来源与详情','Evidence & details')}</Link>}

  </aside>;
}
