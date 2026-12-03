import { expect, test } from '@playwright/test';
const api='http://127.0.0.1:'+(process.env.WALLET_QA_API_PORT??'3781');
test.beforeEach(async({request})=>{expect((await request.post(api+'/reset')).ok()).toBeTruthy();});
test('Claude UI discloses missing configuration and cannot send without consent',async({page})=>{
  await page.route('**/assistant/A/ai/status',r=>r.fulfill({json:{configured:false,model:null,provider:'claude'}}));
  await page.goto('/#cashflow');await page.getByRole('button',{name:'Đọc khoản nợ từ chat',exact:true}).click();
  await expect(page.getByTestId('claude-understanding')).toContainText('Claude chưa được cấu hình');
  await page.getByLabel('Nội dung cho Claude').fill('Mình ứng giúp Lan 250 nghìn, mai Lan gửi lại.');
  await expect(page.getByRole('button',{name:'Nhờ Claude đọc nội dung',exact:true})).toBeDisabled();
  await page.getByRole('checkbox',{name:'Đồng ý gửi nội dung tới Claude',exact:true}).click();
  await expect(page.getByRole('button',{name:'Nhờ Claude đọc nội dung',exact:true})).toBeDisabled();
  await page.screenshot({path:'reports/claude-upgrade/claude-not-configured.png',fullPage:true});
});
test('Claude UI explicit send renders review proposals; API response is mocked only in this browser case',async({page,request})=>{
  const before=await(await request.get(api+'/assistant/A')).json();let submitted=0;
  await page.route('**/assistant/A/ai/status',r=>r.fulfill({json:{configured:true,model:'MOCK-UI-TEST',provider:'claude'}}));
  await page.route('**/assistant/A/understand',async r=>{
    const body=r.request().postDataJSON();expect(body.consent).toBe(true);expect(body.text).toContain('ứng giúp Lan');submitted++;
    await r.fulfill({json:{...before,proposals:[{id:'test-proposal',title:'Lan trả tiền ứng',amount:250000,date:before.plan.payday,party:'Lan',direction:'in',source:'chat',sourceSpan:body.text,status:'pending',missingFields:[],extractionProvider:'claude',extractionModel:'MOCK-UI-TEST'}]}});
  });
  await page.goto('/#cashflow');await page.getByRole('button',{name:'Đọc khoản nợ từ chat',exact:true}).click();
  await expect(page.getByTestId('claude-understanding')).toContainText('MOCK-UI-TEST');
  await page.getByLabel('Nội dung cho Claude').fill('Mình ứng giúp Lan 250 nghìn, mai Lan gửi lại.');
  const send=page.getByRole('button',{name:'Nhờ Claude đọc nội dung',exact:true});await expect(send).toBeDisabled();
  await page.getByRole('checkbox',{name:'Đồng ý gửi nội dung tới Claude',exact:true}).click();await send.click();
  await expect(page.getByTestId('cashflow-proposals')).toContainText('Lan');expect(submitted).toBe(1);
  const after=await(await request.get(api+'/assistant/A')).json();expect(after.balance).toBe(before.balance);expect(after.events).toEqual(before.events);
});
test('Learning UI shows nine features and actual same-context score change after decision',async({page,request})=>{
  await page.goto('/#cashflow');await page.getByRole('button',{name:'Phanh Tay',exact:true}).click();
  await page.getByRole('button',{name:'Kiểm tra khoản mua',exact:true}).click();
  await page.getByRole('button',{name:'Vẫn mua',exact:true}).click();
  const state=await(await request.get(api+'/assistant/A')).json(),change=state.learningModel.lastUpdate;
  await expect(page.getByTestId('learning-score-change')).toContainText(`${change.scoreBefore}/100 → ${change.scoreAfter}/100`);
  expect(change.scoreAfter).toBeLessThan(change.scoreBefore);
  await page.getByRole('button',{name:'Xem cách cá nhân hóa',exact:true}).click();
  await expect(page.getByTestId('learning-profile')).toContainText('9 tín hiệu');
  await expect(page.getByTestId('learning-profile')).toContainText('Trả góp trong kỳ / số dư');
  await page.getByTestId('learning-profile').scrollIntoViewIfNeeded();
  await page.screenshot({path:'reports/claude-upgrade/learning-nine-signals.png',fullPage:true});
});
