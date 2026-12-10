import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
const h=vi.hoisted(()=>({invoke:vi.fn(),verified:true}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getUser:async()=>({data:{user:h.verified?{id:'synthetic-staff'}:null}})},functions:{invoke:h.invoke}}}));
import PlatformChangePassword from '@/pages/platform/PlatformChangePassword';
beforeEach(()=>{vi.clearAllMocks();h.verified=true;h.invoke.mockResolvedValue({data:{success:true},error:null});});afterEach(cleanup);
const mount=()=>render(<MemoryRouter initialEntries={['/platform/change-password']}><Routes><Route path='/platform/change-password' element={<PlatformChangePassword/>}/><Route path='/platform' element={<output data-testid='dashboard'/>}/><Route path='/platform/login' element={<output data-testid='login'/>}/></Routes></MemoryRouter>);
async function fill(){await waitFor(()=>expect(screen.getByLabelText('New password')).toBeInTheDocument());fireEvent.change(screen.getByLabelText('New password'),{target:{value:'SyntheticPassword!123'}});fireEvent.change(screen.getByLabelText('Confirm password'),{target:{value:'SyntheticPassword!123'}});fireEvent.click(screen.getByRole('button',{name:'Update password'}));}
describe('managed first-password change',()=>{
 it('only opens dashboard after the handler confirms completion',async()=>{mount();await fill();expect(await screen.findByTestId('dashboard')).toBeInTheDocument();expect(h.invoke).toHaveBeenCalledWith('change-staff-password',{body:{password:'SyntheticPassword!123'}});});
 it('keeps failed completion on the form with an actionable alert',async()=>{h.invoke.mockResolvedValue({data:{error:'Retry this step'},error:{message:'failed'}});mount();await fill();expect(await screen.findByRole('alert')).toHaveTextContent('Retry this step');expect(screen.queryByTestId('dashboard')).toBeNull();expect(screen.getByRole('button',{name:'Update password'})).toBeEnabled();});
 it('does not accept an unconfirmed response',async()=>{h.invoke.mockResolvedValue({data:{},error:null});mount();await fill();expect(await screen.findByRole('alert')).toBeInTheDocument();expect(screen.queryByTestId('dashboard')).toBeNull();});
 it('returns expired sessions to sign-in',async()=>{h.verified=false;mount();expect(await screen.findByTestId('login')).toBeInTheDocument();expect(h.invoke).not.toHaveBeenCalled();});
 it('rejects mismatch before any server operation',async()=>{mount();await waitFor(()=>expect(screen.getByLabelText('New password')).toBeInTheDocument());fireEvent.change(screen.getByLabelText('New password'),{target:{value:'SyntheticPassword!123'}});fireEvent.change(screen.getByLabelText('Confirm password'),{target:{value:'different'}});fireEvent.click(screen.getByRole('button',{name:'Update password'}));expect(h.invoke).not.toHaveBeenCalled();});
});
