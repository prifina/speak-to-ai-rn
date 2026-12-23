import {demoTwin} from "../../fixtures/demoTwin";
//import {  johanna, prifina, markus, jouko, paulius, helmi } from "@/utils/avatars";
import {getUserKnowledgebase, getUser} from '../../dynamoDB';
import {saveBase64Image, getBase64Image} from '../../s3';
import {isValidUUID} from '../../utils';

import {SPEAK_TO_CDN, NEXT_PUBLIC_APP_DEV, MY_REGION, SPEAK_TO_PUBLIC_TWIN_ID} from '@env';

/* export const config = {
  runtime: "edge",
}; */

export default async function handler(req, res) {
  //const { summary, tokens } = req.body;
  //const body = await req.json();

  // const body = req.body;
  // console.log('BODY ', body);

  try {
    //const name = body.currentUrl.split("/").pop();
    // const url = new URL(body.currentUrl);
    // const name = url.pathname.substring(1);

    if (NEXT_PUBLIC_APP_DEV === 'true') {
      return res.status(200).json({result: {...demoTwin}});
    }
    const name = SPEAK_TO_PUBLIC_TWIN_ID?.trim();
    if (!name || !/^[a-zA-Z0-9_-]{1,128}$/.test(name)) {
      return res.status(503).json({message: 'An authorized public twin is not configured'});
    }
    console.log('NAME ', name);
    let data = {};
    // this is for testing knowledgebase...
    if (isValidUUID(name)) {
      const user = await getUserKnowledgebase(name);
      //console.log("USER ", user.Items)

      if (user.Items !== undefined && user.Items.length > 0) {
        data = user.Items[0];
        data['test-mode'] = true;
      } else {
        //return new Response(JSON.stringify({ message: `Unknown ${name}` }), { status: 400 });
        return res.status(400).json({message: `Unknown ${name}`});
      }
    } else {
      //console.log("ENV ", process.env.NEXT_PUBLIC_APP_DEV, typeof process.env.NEXT_PUBLIC_APP_DEV);
      if (NEXT_PUBLIC_APP_DEV === 'true') {
        data = {...demoTwin};
        console.log('if triggered');
      } else {
        const user = await getUser(name);
        if (user?.['Item'] === undefined) {
          //return new Response(JSON.stringify({ message: `Unknown ${name}` }), { status: 400 });
          return res.status(400).json({message: `Unknown ${name}`});
        } else {
          data = user.Item;
          data['test-mode'] = false;
        }
      }
    }
    if (data.mimeType !== undefined) {
      const fileExtension = data.mimeType.split('/')[1];
      //https://s3.amazonaws.com/cdn.speak-to.ai/avatars/tero1.png

      //MY_REGION=eu-west-1
      data[
        'avatar-url'
      ] = `https://s3.${MY_REGION}.amazonaws.com/${SPEAK_TO_CDN}/avatars/${name}.${fileExtension}`;
      data['avatar'] = await getBase64Image(name, data.mimeType);
    } else {
      await saveBase64Image(data.avatar, name);

      const mimeType = data['avatar'].match(/data:(.*);base64/)[1];
      const fileExtension = mimeType.split('/')[1];
      data[
        'avatar-url'
      ] = `https://s3.${MY_REGION}.amazonaws.com/${SPEAK_TO_CDN}/avatars/${name}.${fileExtension}`;
    }
    // return new Response(JSON.stringify({ result: { ...data, name } }), { status: 200 });
    return res.status(200).json({result: {...data, name}});
  } catch (err) {
    // promise rejects will be captured here...
    console.log('Error', err);
    // return new Response(JSON.stringify({ error: err }), { status: 500 });
    return res.status(500).json({error: err});
  }
}
