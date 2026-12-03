import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { assistantApi, type AssistantState } from './cashflow-api';
import { web as c } from './theme/web';
function Action({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[s.button,disabled&&{opacity:.5}]}><Text style={s.buttonText}>{label}</Text></Pressable>;
}
export function ClaudeUnderstanding({ account, busy, perform }: { account: string; busy: boolean; perform: (op: () => Promise<AssistantState>, message: string) => void }) {
  const [status,setStatus]=useState<{configured:boolean;model:string|null}>();
  const [text,setText]=useState(''),[selfName,setSelfName]=useState(''),[image,setImage]=useState<{dataUrl:string;filename:string}>();
  const [consent,setConsent]=useState(false),[error,setError]=useState('');
  const check=()=>{setError('');void assistantApi.aiStatus(account).then(setStatus).catch(e=>setError(e.message));};
  useEffect(()=>{let active=true;assistantApi.aiStatus(account).then(v=>{if(active)setStatus(v);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[account]);
  return <View style={s.panel} testID="claude-understanding"><Text style={s.title}>Claude hiểu tiếng Việt</Text>
    <Text style={s.body}>{status?.configured?`Claude API · ${status.model} · đọc câu tự nhiên và ảnh`:'Claude chưa được cấu hình ở backend. OCR và quy tắc local bên dưới vẫn sử dụng được.'}</Text>
    <TextInput accessibilityLabel="Nội dung cho Claude" placeholder="Ví dụ: Mình ứng giúp Lan 250 nghìn, mai Lan gửi lại." multiline maxLength={8000} value={text} onChangeText={v=>{setText(v);setImage(undefined);}} style={[s.input,{minHeight:100}]} />
    <TextInput accessibilityLabel="Tên của bạn cho Claude" placeholder="Tên của bạn trong chat (có thể bỏ trống)" maxLength={80} value={selfName} onChangeText={setSelfName} style={s.input} />
    <Text style={s.body}>Hoặc chọn ảnh để Claude Vision đọc trực tiếp.</Text>
    <input aria-label="Ảnh gửi Claude" data-testid="claude-image" type="file" accept="image/png,image/jpeg" disabled={busy} style={{maxWidth:'100%',minHeight:48}} onChange={e=>{
      const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;
      if(!['image/png','image/jpeg'].includes(file.type)||file.size>8*1024*1024){setError('Chọn PNG/JPEG tối đa 8 MB.');return;}
      setError('');const reader=new FileReader();reader.onload=()=>{setImage({dataUrl:String(reader.result),filename:file.name});setText('');};reader.onerror=()=>setError('Không đọc được tệp ảnh.');reader.readAsDataURL(file);
    }} />
    {image&&<Text style={s.body}>Đã chọn: {image.filename}</Text>}
    <Pressable accessibilityRole="checkbox" accessibilityLabel="Đồng ý gửi nội dung tới Claude" accessibilityState={{checked:consent}} aria-checked={consent} onPress={()=>setConsent(!consent)} style={s.consent}><Text style={s.body}>{consent?'☑':'☐'} Tôi đồng ý gửi đoạn chat hoặc ảnh đã chọn tới API Anthropic. Kết quả cần tôi duyệt.</Text></Pressable>
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Action label={busy?'Claude đang đọc…':'Nhờ Claude đọc nội dung'} disabled={busy||!status?.configured||!consent||(!text.trim()&&!image)} onPress={()=>perform(()=>assistantApi.understand(account,{...(image??{text}),selfName,consent:true}),'Claude đã tạo đề xuất. Kiểm tra rồi mới thêm vào lịch.')} />
    {!status?.configured&&<Action label="Kiểm tra lại kết nối Claude" onPress={check} disabled={busy} />}
    <Text style={s.body}>Không tự thêm khoản nợ, trừ tiền hoặc gửi nhắc nợ. Khi API lỗi, ứng dụng báo lỗi; không giả kết quả Claude bằng regex.</Text>
  </View>;
}
export function ClaudeNarration({ account, kind, id }: { account:string;kind:'salary'|'brake';id:string }) {
  const [text,setText]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{setText('');setError('');},[id]);
  return <View style={s.narration}><Action label={busy?'Claude đang viết…':kind==='salary'?'Viết lời gọi bằng Claude':'Viết lời nhắc bằng Claude'} disabled={busy} onPress={()=>{setBusy(true);setError('');assistantApi.narration(account,kind,id).then(v=>setText(v.text)).catch(e=>setError(e.message)).finally(()=>setBusy(false));}} />
    {!!text&&<><Text style={s.body}>{text}</Text><Text style={s.note}>Lời dẫn: Claude · Số tiền, lịch và hậu quả: bộ tính dòng tiền.</Text><Action label="Đọc lời Claude" onPress={()=>{if(typeof speechSynthesis!=='undefined'){speechSynthesis.cancel();const value=new SpeechSynthesisUtterance(text);value.lang='vi-VN';speechSynthesis.speak(value);}}} /></>}
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </View>;
}
const s=StyleSheet.create({panel:{padding:16,borderRadius:20,backgroundColor:'#FFF4FA',gap:12,borderWidth:1,borderColor:'#EED3E3'},title:{fontSize:20,fontWeight:'700',color:c.primary},body:{fontSize:13,lineHeight:20,color:c.ink},input:{minHeight:48,padding:12,borderWidth:1,borderColor:c.border,borderRadius:12,backgroundColor:c.white,color:c.ink,fontSize:14},button:{minHeight:48,padding:12,borderRadius:12,backgroundColor:c.primary,justifyContent:'center',alignItems:'center'},buttonText:{color:'white',fontWeight:'700',fontSize:14},consent:{minHeight:48,justifyContent:'center'},error:{color:c.danger,fontSize:13,lineHeight:20},note:{color:c.muted,fontSize:12,lineHeight:18},narration:{gap:10,marginTop:12}});
