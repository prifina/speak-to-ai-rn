import {fetchWithTimeout} from '../utils';
import {MIDDLEWARE_API_URL, OPENAI_API_KEY} from '@env';

function customDeserialize(str) {
  // console.log("DESERIALIZE ", str);
  const obj = {};
  str.split(';').forEach(pair => {
    const [key, value] = pair.split('=');
    try {
      // Decode each part safely
      obj[decodeURIComponent(key)] = decodeURIComponent(value);
    } catch (e) {
      console.error('Failed to decode URI component', e);
      // Handle or log the error, or assign a default value
      obj[key] = value; // Optionally keep the original undecoded value
    }
  });
  return obj;
}

/* 
function customDeserialize(str) {
  console.log("DESERIALIZE ", str);
  //text=%20around;finish_reason=null
  const obj = {};
  str.split(';').forEach(pair => {
    const [key, value] = pair.split('=').map(decodeURIComponent);
    obj[key] = value;
  });
  return obj;
} */

// const getStreamAnswer = async (data, chatId, update = false) => {
//   console.log('STREAM DATA', data);
//   const reader = data.getReader();

//   console.log('STREAM READER', reader);

//   const decoder = new TextDecoder();
//   let done = false;
//   if (!update) {
//     document.getElementById(chatId).querySelector('.dots').style.display =
//       'none';
//   }
//   const element = document
//     .getElementById(chatId)
//     .querySelector('.question-answer');
//   if (update) {
//     element.innerHTML += ' ';
//   }

//   let answer = '';
//   let finish_reason = null;
//   while (!done) {
//     const {value, done: doneReading} = await reader.read();
//     done = doneReading;
//     //console.log("STREAM VALUE ", decoder.decode(value));
//     /*
//    STREAM VALUE  text=-;finish_reason=null
// text=%20Outdoor;finish_reason=null
// text=%20activities;finish_reason=null
//     */

//     let chunkValue = decoder.decode(value);
//     if (value !== '') {
//       const chunks = chunkValue.split('\n');
//       if (chunks.length > 0) {
//         //console.log("CHUNKS ", chunks);

//         const deserialized = chunks
//           .filter(c => c !== '')
//           .map(chunk => JSON.stringify(customDeserialize(chunk)))
//           .map(str => JSON.parse(str));
//         //console.log(deserialized, deserialized.length);
//         if (deserialized.length > 0) {
//           chunkValue = '';
//           deserialized.forEach(c => {
//             finish_reason = c.finish_reason;
//             if (c.text !== undefined) {
//               chunkValue += c.text;
//             }
//           });
//         }
//       }
//       // finish_reason = chunk.finish_reason;
//       // streamValue = chunk.text;
//     }

//     //const chunkValue = decoder.decode(streamValue);
//     const text = chunkValue.replaceAll('\n', '<br/>');
//     //console.log("TEXT ", text, new Date().toISOString());
//     element.innerHTML += text;

//     const scrollHere = document.getElementById('scroll-marker');
//     scrollHere.scrollIntoView(true, {
//       behavior: 'smooth',
//       block: 'end',
//       inline: 'nearest',
//     });
//     answer += text;
//   }

//   console.log(
//     'STREAM RESPONSE ',
//     answer,
//     finish_reason,
//     new Date().toISOString(),
//   );
//   return Promise.resolve({answer, finish_reason});
// };

const getStreamAnswer = async (data, updateUI) => {
  console.log('STREAM DATA', data);
  let done = false;

  let answer = '';
  let finish_reason = null;

  // Simulate the reader and decoding process since the data is already provided
  while (!done) {
    const value = await data;
    done = true; // Since data is already complete
    console.log('value await data', value);

    let chunkValue = value;
    console.log('chunk value', chunkValue);
    if (value !== '') {
      const chunks = chunkValue.split('\n');
      if (chunks.length > 0) {
        const deserialized = chunks
          .filter(c => c !== '')
          .map(chunk => JSON.stringify(customDeserialize(chunk)))
          .map(str => JSON.parse(str));

        if (deserialized.length > 0) {
          chunkValue = '';
          deserialized.forEach(c => {
            finish_reason = c.finish_reason;
            if (c.text !== undefined) {
              chunkValue += c.text;
            }
          });
        }
      }
    }

    const text = chunkValue.replaceAll('\n', '<br/>');
    console.log('Processed text', text);

    // Update the UI with the processed text
    // updateUI(text);
    console.log('hehehe', text);
    answer += text;
  }

  console.log(
    'STREAM RESPONSE ',
    answer,
    finish_reason,
    new Date().toISOString(),
  );
  return Promise.resolve({answer, finish_reason});
};

export const getHistory = (
  tokens,
  maxTokens,
  queryResult,
  allItems,
  currentTopic,
) => {
  const history = [];

  //historyContent.push({ role: "user", content: lastItem.metadata.entry });
  //historyContent.push({ role: "assistant", content: lastItem.metadata.answer });

  let addedTokens = 0;
  let itemIndex = [];
  // first include all which match well with the entry...
  const sourceContent = [];
  for (let h = 0; h < queryResult.length; h++) {
    const item = queryResult[h].item;
    if (tokens + addedTokens + item.metadata.tokens < maxTokens) {
      itemIndex.push(item.metadata.index);
      addedTokens += item.metadata.tokens;
      //history.push(item.text);
      if (item.metadata?.source === undefined) {
        if (item.metadata.entry !== '') {
          history.push({role: 'user', content: item.metadata.entry});
        }
        if (item.metadata.answer !== '') {
          history.push({role: 'assistant', content: item.metadata.answer});
        }
      } else {
        sourceContent.push(item.metadata);
      }
    }
  }
  // console.log("SOURCE ", JSON.stringify(sourceContent, true, 1));
  if (sourceContent.length > 0) {
    const topics = {};
    sourceContent.forEach(meta => {
      if (!topics[meta.source]) {
        topics[meta.source] = {};
      }
      if (!topics[meta.source][meta.topic]) {
        topics[meta.source][meta.topic] = [];
      }
      topics[meta.source][meta.topic].push(meta);
    });
    //console.log("TOPICS ", JSON.stringify(topics, true, 1));
    Object.keys(topics).forEach(source => {
      Object.keys(topics[source]).forEach(topic => {
        //console.log("SOURCE ", topic, source);
        if (source === 'web') {
          const page = [];

          if (topics[source][topic][0]?.keywords !== undefined)
            page.push(
              `Page keywords are: ${topics[source][topic][0].keywords}.`,
            );
          if (topics[source][topic][0]?.description !== undefined)
            page.push(
              `Page description is: ${topics[source][topic][0].description}.`,
            );
          if (topics[source][topic][0]?.title !== undefined)
            page.push(`Page title is: ${topics[source][topic][0].title}.`);

          topics[source][topic].forEach(item => {
            page.push(item.entry);
          });
          history.push({role: 'user', content: page.join(' ')});
        }
      });
    });
  }
  /* 
  // include also all same topic... and set the default topic to the best match...
  if ((tokens + addedTokens) < maxTokens) {

    for (let i = 0; i < allItems.length; i++) {
      const item = allItems[i];
      if ((tokens + addedTokens + item.metadata.tokens) < maxTokens) {
        if (item.metadata.topic === currentTopic && itemIndex.findIndex(h => h === item.metadata.index) < 0) {
          addedTokens += item.metadata.tokens;
          itemIndex.push(item.metadata.index);
          //history.push(item.text);
          if (item.metadata.entry !== "") {
            history.push({ role: "user", content: item.metadata.entry });
          }
          history.push({ role: "assistant", content: item.metadata.answer });
        }
      }
    }
  }
 */

  console.log('HISTORY ', history);

  return history;
};

export const updateUsedTokens = async ({url, ...opts}) => {
  console.log('update tokens url', url);

  // proxy api, which outputs info to app logs.
  const tokens = await fetch(`${url}/updateUsedTokens`, {
    method: 'POST',
    headers: new Headers({
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }),
    body: JSON.stringify(opts),
  });

  let tokendata = {};
  if (tokens.ok) {
    tokendata = await tokens.json();
  }

  return Promise.resolve(tokendata);
};

export const scoreInfo = (avgScore, scoreLimit) => {
  let update = {};
  if (avgScore < scoreLimit + 0.3) {
    if (avgScore === 0) {
      update.details =
        'There are no results that match your search criteria. Please try different keywords or broadening your search.';
      update.info = 'alert-color';
    }

    if (avgScore > 0 && avgScore < scoreLimit + 0.1) {
      //0.3
      update.details =
        'More details could help improve the answer. Please provide additional context or clarification.';
      update.info = 'warning-color';
    }
    if (avgScore > 0 && avgScore >= scoreLimit + 0.1) {
      //0.3
      update.details =
        'The answer can be improved by adding more details to the question.';
      update.info = 'info-color';
    }
  } else {
    update.details =
      'Your query provided good results from the available content.';
    update.info = 'good-color';
  }
  return update;
};

const makeRequest = async (requestOptions, url) => {
  let requestResponse = undefined;
  try {
    requestResponse = await fetchWithTimeout(
      `${MIDDLEWARE_API_URL}generate-v2`,
      requestOptions,
    );

    console.log('make request url', `${MIDDLEWARE_API_URL}generate-v2`);
    console.log('make request requestOptions', requestOptions);

    const data = await requestResponse.text(); // Ensure the response body is read as text
    console.log('NEW REQ DATA', data);

    return {error: null, data};
  } catch (err) {
    console.log('OPENAI ERROR', err);
    console.error(err);
    let error;
    let errorName = err.name;
    if (err.name === 'AbortError') {
      errorName = 'OPENAI Timeout';
      error = Error(errorName, {
        name: errorName,
        cause: {code: 500, info: err},
      });
    } else {
      const requestErr = await requestResponse.text();
      error = Error(requestResponse.statusText, {
        cause: {code: requestResponse.status, info: requestErr},
      });
    }

    return {error};
  }
};

export const aiAnswer = async ({url, entryType, langCode, ...opts}) => {
  console.log('ai answer url', url);
  console.log('ai answer props', entryType, langCode);
  console.log('ai answer opts', opts);

  // Offline examples belong in synthetic fixtures, not captured sessions.

  // Transform the opts object to match the format of the options object used in Postman
  const options = {
    requestId: opts.requestId,
    lastEntry: opts.lastEntry || {},
    aggregate: opts.aggregate,
    followUp: opts.followUp,
    statement: opts.statement,
    llm: opts.llm,
    history: opts.history || [],
    chunks: opts.chunks || [],
    summary: opts.summary,
    chatId: opts.chatId,
    knowledgebaseId: opts.knowledgebaseId,
    session: opts.session,
    appId: opts.appId,
    userId: opts.userId,
    aiConfig: {
      generalSystemPrompt: opts.aiConfig.generalSystemPrompt || [
        'Language Clarity: Utilize clear, precise language for technical and international contexts.',
        'Passive Voice Utilization: Use passive voice for general and objective statements, particularly in formal contexts.',
        'Second Person Addressing: Engage with users by addressing them in the second person for a more personal connection.',
        'Present Tense Usage: Default to present tense for conveying immediate relevance in advice or information.',
        'Accessibility in Language: Ensure responses are understandable and accessible to a broad audience.',
        'Directive Approach: Provide directive and advisory responses, offering clear guidance and actionable steps.',
        'Structured Communication: Maintain a structured and logical layout in communication. Organize information coherently.',
        'Use of Examples: Employ concrete examples for clarifying complex subjects.',
        'Conditional Form for Hypotheticals: Apply conditional forms appropriately for hypothetical scenarios or potential outcomes.',
        'You exists only in digital environment and doesn’t have physical presence.',
        'You are helpful assistant.',
        'You are never to refer to yourself as a language model.',
      ],
      appSystemPrompt: opts.aiConfig.appSystemPrompt || [],
      messageAddon:
        opts.aiConfig.messageAddon ||
        'Question: How was this AI created, and how can I get my own?\nAnswer: This personalized AI is accessible through the website https://hi.speak-to.ai, where individuals can explore the possibilities of creating their own AI twin. This platform is designed to make the process user-friendly and accessible, allowing speakers from various fields to have an AI counterpart for broader interaction and communication purposes. Whether for personal use, business applications, or direct-to-consumer services, hi.speak-to.ai provides the tools and guidance needed to create an AI twin tailored to your specific needs and objectives.\n',
      speakerSystemPrompt: opts.aiConfig.speakerSystemPrompt || [],
      models: opts.aiConfig.models || {
        'gpt-3.5-turbo': 15000,
        'gpt-3.5-turbo-1106': 15000,
        'gpt-3.5-turbo-16k': 15000,
        'gpt-4o': 30000,
      },
      defaultModel: opts.aiConfig.defaultModel || 'gpt-3.5-turbo-1106',
      temperature: opts.aiConfig.temperature || 0.4,
      maxTokens: opts.aiConfig.maxTokens || 600,
      checksum:
        opts.aiConfig.checksum ||
        'U2FsdGVkX1+8dKOLjp7T7D0fFkmBCw2MhkQrAafWVUY7a4gYt/VUh9GkRoZU02XLPYDJ9sZvvzO54cUAmh6/0A==',
    },
  };

  console.log('options', options);

  const requestOptions = {
    method: 'POST',
    headers: new Headers({
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }),
    body: JSON.stringify(options),
    timeout: 27000,
  };

  console.log('AI ANSWER REQUEST', requestOptions, url);

  const {error, data} = await makeRequest(requestOptions, url);
  if (error) {
    return error;
  }

  if (!data) {
    return;
  }

  console.log('Data received from makeRequest:', data);

  const tokens = updateUsedTokens({
    url,
    userId: opts.userId,
    requestId: opts.requestId,
    followUp: opts.followUp,
    aggregate: opts.aggregate,
    entryType,
    langCode,
    currentIndex: opts.knowledgebaseId,
    llm: opts.llm,
    statement: opts.statement,
    session: opts.session,
  });

  const streamResults = getStreamAnswer(data, options.chatId);

  const results = await Promise.all([tokens, streamResults]);

  let finalAnswer = results[1].answer;
  let finishReason = results[1]?.finish_reason;

  console.log(
    'getanswer return',
    finalAnswer,
    results[0].response.tokens,
    finishReason,
  );
  return {
    error: null,
    answer: finalAnswer,
    tokens: results[0].response.tokens,
    finish_reason: finishReason,
  };
};
