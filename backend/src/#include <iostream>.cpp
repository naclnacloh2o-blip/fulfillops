#include <iostream>
#include <vector>
#include <string>

using namespace std;

int main(){
    ios:: sync_with_stdio(false);
    cin.tie(nullptr);
    
    int a,b;
    cin >> a >> b;
    
    string str;
    cin >> str;
    
    vector<int> S(a+1,0);
    for(int i=1;i<=a;i++){
        char ch;
        cin >> ch; 
        S[i] = S[i-1] + (str[i-1]=='0' ? 1 : 0);
    }
    int ans = 0;
    for(int i= b;i<=a;i++){
        if(S[i]-S[i-b]==b){
            ans++;
        }
    }
    cout << ans;
    
}