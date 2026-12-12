import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync, readdirSync} from 'node:fs';

const context={window:{},document:{addEventListener(){}}};
vm.createContext(context);
for(const file of ['site-data.js','paper-stories.js','paper-explainer.js'])
  vm.runInContext(readFileSync(new URL('../assets/'+file,import.meta.url),'utf8'),context);
const {paperStories:stories,paperExplainer:viewer,siteData}=context.window;

test('verified framework assets exist with matching lossless WebP dimensions',()=>{
  const figures=stories.filter(s=>s.figure);
  assert.equal(figures.length,15);
  for(const {id,figure} of figures){
    assert.match(figure.src,new RegExp(`^assets/paper-figures/${id}\\.webp$`));
    const bytes=readFileSync(new URL('../'+figure.src,import.meta.url));
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    const vp8l=bytes.indexOf(Buffer.from('VP8L'));
    assert.ok(vp8l>=12,'Figure must remain lossless');
    assert.equal(bytes[vp8l+8],0x2f);
    const bits=bytes.readUInt32LE(vp8l+9);
    assert.equal((bits&0x3fff)+1,figure.width,id);
    assert.equal(((bits>>>14)&0x3fff)+1,figure.height,id);
    assert.ok(figure.sourceFigureNumber);
    assert.ok(figure.alt.length>20);
  }
});

test('the viewer displays the source figure rather than generating a replacement diagram',()=>{
  for(const story of stories.filter(s=>s.figure)){
    const html=viewer.figureMarkup(story);
    assert.match(html,/<img class="pe-original-image"/);
    assert.ok(html.includes(`src="${story.figure.src}"`));
    assert.doesNotMatch(html,/<svg\b/);
    assert.match(html,/loading="eager"/);
    const preview=viewer.figureMarkup(story,{thumbnail:true});
    assert.match(preview,/loading="lazy"/);
    assert.ok(preview.includes(`src="assets/paper-figures/thumbs/${story.id}.webp"`));
  }
});

test('shared paper links resolve to an overview or a specific reviewed step',()=>{
  for(const story of stories){
    const hash='#paper/'+story.id;
    assert.equal(viewer.resolveLink(hash).story,story);
    assert.equal(viewer.resolveLink(hash).number,0);
    for(let step=1;step<=story.steps.length;step++){
      const link=viewer.resolveLink(hash+'/'+step);
      assert.equal(link.story,story);
      assert.equal(link.number,step);
    }
    assert.equal(viewer.resolveLink(hash+'/'+(story.steps.length+1)),undefined);
    assert.doesNotMatch(viewer.buttons({storyId:story.id}),/data-autoplay="true"/);
  }
  for(const hash of ['#publications','#paper-psdnet','#paper/missing','#paper/psdnet/0','#paper/psdnet/2extra']){
    assert.equal(viewer.resolveLink(hash),undefined);
  }
});

test('phone zoom keeps every highlighted branch in the viewport',()=>{
  const width=338,height=272;
  for(const story of stories){
    const figure=story.walkthroughFigure||story.figure;
    const fitWidth=Math.min(width,height*figure.width/figure.height);
    const fitHeight=fitWidth*figure.height/figure.width;
    for(const group of figure.regions){
      const {x,y,scale}=viewer.focusedRegion(group,width,height,fitWidth,fitHeight);
      assert.ok(scale>=1 && scale<=4,story.id);
      const w=fitWidth*scale,h=fitHeight*scale;
      const left=Math.max(0,Math.min(w-width,x*w-width/2));
      const top=Math.max(0,Math.min(h-height,y*h-height/2));
      for(const r of [group].flat()){
        assert.ok(r.x*w>=left-.01 && (r.x+r.width)*w<=left+width+.01,story.id);
        assert.ok(r.y*h>=top-.01 && (r.y+r.height)*h<=top+height+.01,story.id);
      }
    }
  }
  const figure=stories.find(s=>s.id==='psdnet').figure;
  assert.ok(viewer.focusedRegion(figure.regions[0],width,height,width,width*figure.height/figure.width).scale>2);
});

test('reviewed method figures preserve source assets and enable matching walkthroughs',()=>{
  assert.equal(stories.length,15);
  assert.equal(stories.filter(s=>s.walkthroughFigure).length,3);
  for(const story of stories){
    assert.equal(viewer.hasReviewedContent(story),true,story.id);
    assert.equal(viewer.hasAnimation(story),true,story.id);
    assert.ok(story.problem?.length>20 && story.summary?.length>20 && story.takeaway?.length>20);
    const figure=story.walkthroughFigure||story.figure;
    const html=viewer.figureMarkup(story,{presentation:'animation',active:0});
    assert.ok(html.includes(`src="${figure.src}"`));
    assert.match(html,/data-pe-region="0"/);
    assert.equal(figure.regions.length,story.steps.length);
    if(story.walkthroughFigure){
      const bytes=readFileSync(new URL('../'+figure.src,import.meta.url));
      assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
      const offset=bytes.indexOf(Buffer.from('VP8L'));assert.ok(offset>=12);
      const bits=bytes.readUInt32LE(offset+9);
      assert.equal((bits&0x3fff)+1,figure.width);assert.equal(((bits>>>14)&0x3fff)+1,figure.height);
      assert.ok(figure.sourceFigureNumber && figure.sourceUrl);
    }
  }
});

test('invalid step and region shapes safely disable the walkthrough',()=>{
  for(const malformed of [s=>s.steps='ab',s=>s.steps[0]=null,s=>s.steps[0].description=3,s=>s.figure.regions='abc',s=>s.figure.regions[0]=null,s=>s.figure.regions[0]=[]]){
    const story=JSON.parse(JSON.stringify(stories[0]));malformed(story);
    assert.equal(viewer.hasAnimation(story),false);
  }
});

test('missing figures cannot produce a substitute graphic or animation entry',()=>{
  const notice={id:'unverified-figure',title:'Unverified figure',steps:[]};
  assert.equal(viewer.figureMarkup(notice),'');
  assert.equal(viewer.buttons({storyId:notice.id}),'');
  assert.equal(viewer.hasAnimation(notice),false);
});

test('a method walkthrough requires matching valid regions within the actual image',()=>{
  const story=JSON.parse(JSON.stringify(stories[0]));
  story.contentReview={status:'verified',basis:'full-manuscript'};
  assert.equal(viewer.hasAnimation(story),true);
  story.figure.regions[0].width=2;
  assert.equal(viewer.hasAnimation(story),false);
  story.figure.regions=story.figure.regions.slice(0,2);
  assert.equal(viewer.hasAnimation(story),false);
});

test('figure extraction alone cannot enable a manuscript explanation',()=>{
  const story=JSON.parse(JSON.stringify(stories[0]));
  delete story.contentReview;
  assert.equal(viewer.hasReviewedContent(story),false);
  assert.equal(viewer.hasAnimation(story),false);
  context.window.paperStories.unshift(story);
  const buttons=viewer.buttons({storyId:story.id});
  assert.match(buttons,/Paper framework/);
  assert.doesNotMatch(buttons,/Method walkthrough/);
  context.window.paperStories.shift();
  story.contentReview={status:'verified',basis:'figure-only'};
  assert.equal(viewer.hasAnimation(story),false);
});

test('accepted framework metadata and the deployable figure directory contain no manuscript PDF',()=>{
  for(const story of stories.filter(s=>s.publicationStatus==='accepted')){
    const serialized=JSON.stringify(story);
    assert.doesNotMatch(serialized,/https?:|\.pdf|\/Users\//);
    assert.equal(story.figure.sourceUrl,undefined);
  }
  assert.ok(readdirSync(new URL('../assets/paper-figures/',import.meta.url)).every(name=>name==='thumbs'||name.endsWith('.webp')));
});

test('each framework has one 560px list preview with its original aspect ratio',()=>{
  const directory=new URL('../assets/paper-figures/thumbs/',import.meta.url);
  assert.deepEqual(readdirSync(directory).sort(),Array.from(stories,s=>s.id+'.webp').sort());
  for (const {id,figure} of stories) {
    const bytes=readFileSync(new URL(id+'.webp',directory));
    const chunk=bytes.indexOf('VP8 ');
    assert.ok(chunk>=12,id);
    assert.equal(bytes.readUInt16LE(chunk+14)&0x3fff,560,id);
    const height=bytes.readUInt16LE(chunk+16)&0x3fff;
    assert.ok(Math.abs(height-560*figure.height/figure.width)<1,id);
  }
});
