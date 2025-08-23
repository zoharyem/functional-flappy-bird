/**
 * Inside this file you will use the classes and functions from rx.js
 * to add visuals to the svg element in index.html, animate them, and make them interactive.
 *
 * Study and complete the tasks in observable exercises first to get ideas.
 *
 * Course Notes showing Asteroids in FRP: https://tgdwyer.github.io/asteroids/
 *
 * You will be marked on your functional programming style
 * as well as the functionality that you implement.
 *
 * Document your code!
 */

import "./style.css";

import {
    Observable,
    catchError,
    filter,
    fromEvent,
    interval,
    map,
    scan,
    switchMap,
    take,
    delay, // Imported 
    of, // Imported 
    from, // Imported
    mergeMap, // Imported
    skip,
    concatMap,
    merge
} from "rxjs";
import { fromFetch } from "rxjs/fetch";
import { Pipe } from "stream";
import { Key, State, Body} from "./types.ts";
import { render } from "./view.ts";
import { exit } from "process";

/** Constants */

export const Viewport = {
    CANVAS_WIDTH: 600,
    CANVAS_HEIGHT: 400,
} as const;

export const Birb = {
    WIDTH: 42,
    HEIGHT: 30,
} as const;

export const Constants = {
    PIPE_WIDTH: 50,
    TICK_RATE_MS: 10, // Might need to change this!
} as const;

const initialState: State = {
    gameEnd: false,
    gamePipes: [],
    exit: [],
    birb: createBirb(),
    objCount: 0
};

/**
 * Updates the state by proceeding with one time step.
 *
 * @param s Current state
 * @returns Updated state
 */
const tick = (s: State) => s;

// outlines a class template for classes that represent an action.
// Action applies a state change to the game. for example, creating a new object
interface Action {
  apply(s: State): State;
}

class jump { // will implement action

}

// an action that spawns a pipe in the game, returning a new state from the apply fucntion.
class GamePipeSpawn implements Action {
    constructor(
        public readonly gap_y:number, 
        public readonly gap_height: number) {}
    apply = (s: State) => (
        {...s,
        gamePipes: s.gamePipes.concat(createPipeSet(s, this.gap_y, this.gap_height)),
        objCount: s.objCount + 2
    })
}

// an action triggers a tick in the game
class Tick implements Action {
    constructor() {}
    apply = (s: State): State => {
        const expire = (body: Body): boolean => (body.xPos + body.width) < 0; // checks if the object has gone out of view
        const expiredPipes: ReadonlyArray<Body> = s.gamePipes.filter(expire)
        const activePipes: ReadonlyArray<Body> = s.gamePipes.filter(body => !expire(body))
        return ({...s,
        gamePipes: activePipes.map(moveObj),
        exit: expiredPipes})
    }
};


// function for creating a set of pipes body
// code follows sample exmaple
function createPipeSet(s: State, gap_y:number, gap_height: number):ReadonlyArray<Body> {
    const pipeGapY = gap_y*Viewport.CANVAS_HEIGHT; // vertical center of the gap
    const pipeGapHeight = gap_height*Viewport.CANVAS_HEIGHT;

    return [ {
        id: `pipe${s.objCount}`,
        xPos: Viewport.CANVAS_WIDTH,
        yPos: 0,
        width: Constants.PIPE_WIDTH,
        height: pipeGapY - pipeGapHeight / 2,
        xVelocity: -2 // moves left every tick
    },{
        id: `pipe${s.objCount + 1}`,
        xPos: Viewport.CANVAS_WIDTH,
        yPos: pipeGapY + pipeGapHeight / 2,
        width: Constants.PIPE_WIDTH,
        height: Viewport.CANVAS_HEIGHT - (pipeGapY + pipeGapHeight / 2),
        xVelocity: -2 // moves left every tick
    },  
]
}

function createBirb(): Body {
    return {
        id: 'birb',
        xPos: Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2,
        yPos: Viewport.CANVAS_HEIGHT / 2 - Birb.HEIGHT / 2,
        width: Birb.WIDTH,
        height: Birb.HEIGHT,
        xVelocity: 0
    }
}

// function for creating a pipe body
function createPipe(s: State, height:number, y: number):Body {
    return {
        id: `pipe${s.objCount}`,
        xPos: 0,
        yPos: 0,
        width: Constants.PIPE_WIDTH,
        height: 0,
        xVelocity: -1 // moves left every tick
    }
}

// a function used to move objects
const moveObj = (object: Body) => <Body>{
    ...object,
    xPos: object.xPos + object.xVelocity
}


// An observable that emits the model data (game state) used to render side effects
export const state$ = (csvContents: string): Observable<State> => {
    /** User input */

    const key$ = fromEvent<KeyboardEvent>(document, "keypress");
    const fromKey = (keyCode: Key) =>
        key$.pipe(filter(({ code }) => code === keyCode));

    /** Determines the rate of time steps */
    const tick$: Observable<Tick> = interval(Constants.TICK_RATE_MS)
        .pipe(map(_=> new Tick()))

    // an observable that emmits each pipe's data from the csv one by one with each delayed according to the csv file
    // skips first value to avoid csv titles
    const pipeSpawner$: Observable<GamePipeSpawn> = of(csvContents).pipe(
        mergeMap(csvContents => {
                    //**Extracting gamePipes data from csv string into 2D array*/
                    const gamePipes: ReadonlyArray<string> = csvContents.split("\r\n");
                    const gamePipeVals: ReadonlyArray<ReadonlyArray<string>> = gamePipes.map(pipes => pipes.split(","));
                    
                    //creating an observable out of the game's pipes
                    //this is an observable conatining arrays which each represent a pipe from the csv file
                    return of(...gamePipeVals).pipe(skip(1)) // skip csv titles
                    }
                ),
        mergeMap(gamePipe => of(new GamePipeSpawn(Number(gamePipe[0]), Number(gamePipe[1])))
        .pipe(
            delay(1000*Number(gamePipe[2])) // set delay of pipe equal to value from csv in seconds
            )
        ))

    // all game actions are placed into a single stream of observables 
    // each action class is called to create a new game state as it enters
    // game states are accumulated using a scanner 
    const actions$: Observable<State> = 
        merge(pipeSpawner$, tick$)
            .pipe(
                scan((state, action) => reduceState(state, action), initialState
            ));
    
    return actions$
};

/** 
 * reduce state function taken from asteroids sample code
 * state transducer
 * @param s input State
 * @param action type of action to apply to the State
 * @returns a new State 
 */
const reduceState = (s: State, action: Action) => action.apply(s);

// The following simply runs your main function on load.  Make sure to leave it in place.
// You should not need to change this, beware if you are.
if (typeof window !== "undefined") {
    const { protocol, hostname, port } = new URL(import.meta.url);
    const baseUrl = `${protocol}//${hostname}${port ? `:${port}` : ""}`;
    const csvUrl = `${baseUrl}/assets/map.csv`;

    // Get the file from URL
    const csv$ = fromFetch(csvUrl).pipe(
        switchMap(response => {
            if (response.ok) {
                return response.text();
            } else {
                throw new Error(`Fetch error: ${response.status}`);
            }
        }),
        catchError(err => {
            console.error("Error fetching the CSV file:", err);
            throw err;
        }),
    );

    // Observable: wait for first user click
    const click$ = fromEvent(document.body, "mousedown").pipe(take(1));

    csv$.pipe(
        switchMap(contents =>
            // On click - start the game
            click$.pipe(switchMap(() => state$(contents))),
        ),
    ).subscribe(render());
}