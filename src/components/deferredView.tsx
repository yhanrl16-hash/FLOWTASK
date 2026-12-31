import React,{Suspense,lazy} from 'react';

// Keep navigation available when a module fails to load after a deployment.
class ViewBoundary extends React.Component<React.PropsWithChildren,{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    if(this.state.failed)return <p role="alert">Não foi possível abrir esta tela. Salve as alterações em andamento e atualize a página para tentar novamente.</p>;
    return this.props.children;
  }
}
export function deferredView<P extends object>(load:()=>Promise<{default:React.ComponentType<P>}>){
  const View=lazy(load) as React.ComponentType<P>;
  return function DeferredView(props:P){
    return <ViewBoundary><Suspense fallback={<p role="status">Carregando tela…</p>}><View {...props}/></Suspense></ViewBoundary>;
  };
}
